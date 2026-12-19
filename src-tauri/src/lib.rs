use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::Manager;

#[derive(Serialize)]
struct MachineProfile {
    cpus: usize,
    memoire_go: u64,
    profil: String,
}

#[tauri::command]
fn mesurer_machine() -> MachineProfile {
    let cpus = num_cpus_fallback();
    let memoire_go = memoire_totale_go();

    let profil = if cpus <= 2 || memoire_go < 6 {
        "leger"
    } else if cpus <= 4 || memoire_go < 12 {
        "standard"
    } else {
        "confort"
    };

    MachineProfile {
        cpus,
        memoire_go,
        profil: profil.into(),
    }
}

#[derive(Deserialize)]
struct ClipExport {
    source: String,
    debut_ms: u64,
    offset_ms: u64,
    duree_ms: u64,
    #[serde(default = "un")]
    vitesse: f32,
    #[serde(default)]
    sens_inverse: bool,
    #[serde(default)]
    fige: bool,
    #[serde(default)]
    filtre: String,
    #[serde(default)]
    effets: Vec<String>,
    #[serde(default)]
    #[allow(dead_code)]
    transition_sortie: String,
    #[serde(default)]
    transition_duree_ms: u64,
    #[serde(default)]
    recadrage_x: f32,
    #[serde(default)]
    recadrage_y: f32,
    #[serde(default = "un")]
    recadrage_l: f32,
    #[serde(default = "un")]
    recadrage_h: f32,
    #[serde(default)]
    rotation: f32,
}

fn filtre_ff(id: &str) -> Option<&'static str> {
    match id {
        "chaud"   => Some("eq=saturation=1.2:gamma_r=1.05:gamma_b=0.95"),
        "froid"   => Some("eq=saturation=1.1:gamma_r=0.95:gamma_b=1.1"),
        "nb"      => Some("hue=s=0,eq=contrast=1.1"),
        "vintage" => Some("curves=vintage"),
        "eclat"   => Some("eq=saturation=1.35:contrast=1.1"),
        "doux"    => Some("eq=brightness=0.06:contrast=0.92:saturation=0.95"),
        _ => None,
    }
}

fn effet_ff(id: &str) -> Option<&'static str> {
    match id {
        "flou"     => Some("boxblur=2:2"),
        "vignette" => Some("vignette"),
        "miroir"   => Some("hflip"),
        _ => None,
    }
}

fn un() -> f32 { 1.0 }

fn chaine_atempo(v: f32) -> String {
    // atempo accepte 0.5..2.0 ; on chaine pour sortir de cette plage.
    let mut reste = v as f64;
    let mut parts: Vec<String> = Vec::new();
    while reste > 2.0 { parts.push("atempo=2.0".into()); reste /= 2.0; }
    while reste < 0.5 { parts.push("atempo=0.5".into()); reste /= 0.5; }
    parts.push(format!("atempo={:.4}", reste));
    parts.join(",")
}

#[derive(Deserialize)]
struct Resolution {
    l: u32,
    h: u32,
}

fn trouver_ffmpeg(handle: &tauri::AppHandle) -> Result<PathBuf, String> {
    let exe_dir = handle
        .path()
        .resource_dir()
        .map_err(|e| e.to_string())?;

    for candidat in &[
        exe_dir.join("bin").join("ffmpeg.exe"),
        exe_dir.join("ffmpeg.exe"),
        PathBuf::from("bin/ffmpeg.exe"),
        PathBuf::from("ffmpeg.exe"),
        PathBuf::from("D:/Cutbox/bin/ffmpeg.exe"),
    ] {
        if candidat.exists() {
            return Ok(candidat.clone());
        }
    }
    Err("FFmpeg introuvable. Depose ffmpeg.exe dans D:\\Cutbox\\bin\\.".into())
}

fn encoder_clip(
    ffmpeg: &Path,
    clip: &ClipExport,
    r: &Resolution,
    out: &Path,
    fade_in_ms: u64,
    fade_out_ms: u64,
) -> Result<(), String> {
    if clip.fige {
        return encoder_fige(ffmpeg, clip, r, out);
    }
    let v = if clip.vitesse > 0.01 { clip.vitesse } else { 1.0 };
    // Source consommee = duree_ms × vitesse
    let duree_source_ms = ((clip.duree_ms as f32) * v).round() as u64;

    let mut vf_chain = String::new();
    if (v - 1.0).abs() > 0.001 {
        vf_chain.push_str(&format!("setpts=PTS/{:.4},", v));
    }
    if clip.sens_inverse {
        vf_chain.push_str("reverse,");
    }
    // Rotation d'abord (le crop se fait ensuite sur l'image tournée)
    if clip.rotation.abs() > 0.5 {
        let rad = clip.rotation * std::f32::consts::PI / 180.0;
        vf_chain.push_str(&format!("rotate={:.4}:fillcolor=black,", rad));
    }
    // Recadrage : crop en proportions de la source
    if clip.recadrage_l < 0.999 || clip.recadrage_h < 0.999 || clip.recadrage_x > 0.001 || clip.recadrage_y > 0.001 {
        vf_chain.push_str(&format!(
            "crop=iw*{:.4}:ih*{:.4}:iw*{:.4}:ih*{:.4},",
            clip.recadrage_l.max(0.05),
            clip.recadrage_h.max(0.05),
            clip.recadrage_x.max(0.0),
            clip.recadrage_y.max(0.0),
        ));
    }
    if let Some(f) = filtre_ff(&clip.filtre) {
        vf_chain.push_str(f);
        vf_chain.push(',');
    }
    for id in &clip.effets {
        if let Some(e) = effet_ff(id) { vf_chain.push_str(e); vf_chain.push(','); }
    }
    vf_chain.push_str(&format!(
        "scale={}:{}:force_original_aspect_ratio=decrease,pad={}:{}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30",
        r.l, r.h, r.l, r.h
    ));
    let duree_s = clip.duree_ms as f64 / 1000.0;
    if fade_in_ms > 0 {
        let d = fade_in_ms as f64 / 1000.0;
        vf_chain.push_str(&format!(",fade=t=in:st=0:d={:.3}", d));
    }
    if fade_out_ms > 0 {
        let d = fade_out_ms as f64 / 1000.0;
        let st = (duree_s - d).max(0.0);
        vf_chain.push_str(&format!(",fade=t=out:st={:.3}:d={:.3}", st, d));
    }

    let mut af_chain = String::new();
    if (v - 1.0).abs() > 0.001 {
        af_chain.push_str(&chaine_atempo(v));
    }
    if clip.sens_inverse {
        if !af_chain.is_empty() { af_chain.push(','); }
        af_chain.push_str("areverse");
    }

    let mut cmd = Command::new(ffmpeg);
    cmd.args(["-y", "-ss"])
        .arg(format!("{}ms", clip.offset_ms))
        .arg("-i")
        .arg(&clip.source)
        .arg("-t")
        .arg(format!("{}ms", duree_source_ms))
        .args(["-vf"])
        .arg(&vf_chain);
    if !af_chain.is_empty() {
        cmd.args(["-af"]).arg(&af_chain);
    }
    cmd.args(["-t"])
        .arg(format!("{}ms", clip.duree_ms))
        .args(["-c:v", "libopenh264", "-b:v", "6M"])
        .args(["-c:a", "aac", "-b:a", "192k", "-ac", "2", "-ar", "48000"])
        .arg(out);

    let output = cmd.output().map_err(|e| format!("FFmpeg clip : {e}"))?;
    if !output.status.success() {
        let err = String::from_utf8_lossy(&output.stderr);
        return Err(format!("FFmpeg clip : {}", err.lines().last().unwrap_or("echec")));
    }
    Ok(())
}

fn encoder_fige(
    ffmpeg: &Path,
    clip: &ClipExport,
    r: &Resolution,
    out: &Path,
) -> Result<(), String> {
    // On produit directement une video a partir d'une frame tenue.
    let sec = clip.duree_ms as f64 / 1000.0;
    let vf = format!(
        "scale={}:{}:force_original_aspect_ratio=decrease,pad={}:{}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=30",
        r.l, r.h, r.l, r.h
    );
    let output = Command::new(ffmpeg)
        .args(["-y", "-ss"])
        .arg(format!("{}ms", clip.offset_ms))
        .args(["-i"])
        .arg(&clip.source)
        .args(["-frames:v", "1", "-f", "image2pipe", "-vcodec", "mjpeg", "-"])
        .output()
        .map_err(|e| format!("FFmpeg fige extraction : {e}"))?;
    if !output.status.success() {
        let err = String::from_utf8_lossy(&output.stderr);
        return Err(format!("FFmpeg fige extraction : {}", err.lines().last().unwrap_or("echec")));
    }
    let frame_path = out.with_extension("jpg");
    std::fs::write(&frame_path, &output.stdout).map_err(|e| e.to_string())?;

    let output = Command::new(ffmpeg)
        .args(["-y", "-loop", "1", "-framerate", "30", "-i"])
        .arg(&frame_path)
        .args(["-f", "lavfi", "-i"])
        .arg(format!("anullsrc=r=48000:cl=stereo:d={:.3}", sec))
        .args(["-t"])
        .arg(format!("{:.3}", sec))
        .args(["-vf"])
        .arg(&vf)
        .args(["-c:v", "libopenh264", "-b:v", "6M"])
        .args(["-c:a", "aac", "-b:a", "192k"])
        .args(["-shortest"])
        .arg(out)
        .output()
        .map_err(|e| format!("FFmpeg fige : {e}"))?;
    let _ = std::fs::remove_file(&frame_path);
    if !output.status.success() {
        let err = String::from_utf8_lossy(&output.stderr);
        return Err(format!("FFmpeg fige : {}", err.lines().last().unwrap_or("echec")));
    }
    Ok(())
}

fn generer_noir(ffmpeg: &Path, r: &Resolution, duree_ms: u64, out: &Path) -> Result<(), String> {
    let sec = duree_ms as f64 / 1000.0;
    let output = Command::new(ffmpeg)
        .args(["-y", "-f", "lavfi", "-i"])
        .arg(format!(
            "color=c=black:s={}x{}:r=30:d={:.3}",
            r.l, r.h, sec
        ))
        .args(["-f", "lavfi", "-i"])
        .arg(format!("anullsrc=r=48000:cl=stereo:d={:.3}", sec))
        .args(["-c:v", "libopenh264", "-b:v", "6M"])
        .args(["-c:a", "aac", "-b:a", "192k"])
        .arg(out)
        .output()
        .map_err(|e| format!("FFmpeg noir : {e}"))?;
    if !output.status.success() {
        let err = String::from_utf8_lossy(&output.stderr);
        return Err(format!("FFmpeg noir : {}", err.lines().last().unwrap_or("echec")));
    }
    Ok(())
}

#[tauri::command]
fn exporter_simple(
    handle: tauri::AppHandle,
    sortie: String,
    clips: Vec<ClipExport>,
    resolution: Resolution,
    srt: Option<String>,
) -> Result<String, String> {
    if clips.is_empty() {
        return Err("Aucun clip.".into());
    }
    let ffmpeg = trouver_ffmpeg(&handle)?;

    let mut tris: Vec<&ClipExport> = clips.iter().collect();
    tris.sort_by_key(|c| c.debut_ms);

    let tmp_dir = std::env::temp_dir().join(format!("cutbox_export_{}", std::process::id()));
    std::fs::create_dir_all(&tmp_dir).map_err(|e| e.to_string())?;

    let mut liste = String::new();
    let mut tete: u64 = 0;
    let mut idx = 0usize;

    for c in &tris {
        if c.debut_ms > tete {
            let gap = c.debut_ms - tete;
            let out = tmp_dir.join(format!("seg_{:04}.mp4", idx));
            generer_noir(&ffmpeg, &resolution, gap, &out)?;
            liste.push_str(&format!(
                "file '{}'\n",
                out.to_string_lossy().replace('\\', "/")
            ));
            idx += 1;
        }
        let out = tmp_dir.join(format!("seg_{:04}.mp4", idx));
        let i_actuel = tris.iter().position(|x| std::ptr::eq(*x, *c)).unwrap_or(0);
        let fade_out = c.transition_duree_ms;
        let fade_in = if i_actuel > 0 { tris[i_actuel - 1].transition_duree_ms } else { 0 };
        encoder_clip(&ffmpeg, c, &resolution, &out, fade_in, fade_out)?;
        liste.push_str(&format!(
            "file '{}'\n",
            out.to_string_lossy().replace('\\', "/")
        ));
        idx += 1;
        tete = c.debut_ms + c.duree_ms;
    }

    let liste_path = tmp_dir.join("liste.txt");
    std::fs::write(&liste_path, &liste).map_err(|e| e.to_string())?;

    let avec_sous_titres = srt.as_ref().map(|s| !s.trim().is_empty()).unwrap_or(false);

    let avec_fades = tris.iter().any(|c| c.transition_duree_ms > 0);
    if avec_sous_titres || avec_fades {
        let mut vf = String::new();
        if avec_sous_titres {
            let srt_path = tmp_dir.join("sous-titres.srt");
            std::fs::write(&srt_path, srt.as_deref().unwrap_or("")).map_err(|e| e.to_string())?;
            let p = srt_path.to_string_lossy().replace('\\', "/").replace(':', "\\:");
            vf.push_str(&format!("subtitles='{}'", p));
        } else {
            vf.push_str("null");
        }
        let out = Command::new(&ffmpeg)
            .args(["-y", "-f", "concat", "-safe", "0", "-i"])
            .arg(&liste_path)
            .args(["-vf"]).arg(&vf)
            .args(["-c:v", "libopenh264", "-b:v", "6M"])
            .args(["-c:a", "aac", "-b:a", "192k"])
            .args(["-movflags", "+faststart"])
            .arg(&sortie)
            .output()
            .map_err(|e| format!("FFmpeg concat : {e}"))?;
        if !out.status.success() {
            let err = String::from_utf8_lossy(&out.stderr);
            return Err(format!("FFmpeg concat : {}", err.lines().last().unwrap_or("echec")));
        }
    } else {
        let out = Command::new(&ffmpeg)
            .args(["-y", "-f", "concat", "-safe", "0", "-i"])
            .arg(&liste_path)
            .args(["-c", "copy", "-movflags", "+faststart"])
            .arg(&sortie)
            .output()
            .map_err(|e| format!("FFmpeg concat : {e}"))?;
        if !out.status.success() {
            let err = String::from_utf8_lossy(&out.stderr);
            return Err(format!("FFmpeg concat : {}", err.lines().last().unwrap_or("echec")));
        }
    }

    let _ = std::fs::remove_dir_all(&tmp_dir);
    Ok(sortie)
}

fn num_cpus_fallback() -> usize {
    std::thread::available_parallelism()
        .map(|n| n.get())
        .unwrap_or(2)
}

#[cfg(target_os = "windows")]
fn memoire_totale_go() -> u64 {
    use std::mem::zeroed;
    #[repr(C)]
    struct MemoryStatusEx {
        dw_length: u32,
        dw_memory_load: u32,
        ull_total_phys: u64,
        ull_avail_phys: u64,
        ull_total_page_file: u64,
        ull_avail_page_file: u64,
        ull_total_virtual: u64,
        ull_avail_virtual: u64,
        ull_avail_extended_virtual: u64,
    }
    extern "system" {
        fn GlobalMemoryStatusEx(lp_buffer: *mut MemoryStatusEx) -> i32;
    }
    unsafe {
        let mut m: MemoryStatusEx = zeroed();
        m.dw_length = std::mem::size_of::<MemoryStatusEx>() as u32;
        if GlobalMemoryStatusEx(&mut m) != 0 {
            m.ull_total_phys / (1024 * 1024 * 1024)
        } else {
            4
        }
    }
}

#[cfg(not(target_os = "windows"))]
fn memoire_totale_go() -> u64 {
    8
}

// ---- Transcription : extraction audio + whisper.cpp local ----

fn trouver_whisper(handle: &tauri::AppHandle) -> Option<(PathBuf, PathBuf)> {
    let exe_dir = handle.path().resource_dir().ok()?;
    let candidats_bin = [
        exe_dir.join("bin").join("whisper.exe"),
        exe_dir.join("whisper.exe"),
        PathBuf::from("D:/Cutbox/bin/whisper.exe"),
        PathBuf::from("bin/whisper.exe"),
    ];
    let bin = candidats_bin.into_iter().find(|p| p.exists())?;
    let candidats_mod = [
        exe_dir.join("bin").join("whisper-model.bin"),
        exe_dir.join("whisper-model.bin"),
        PathBuf::from("D:/Cutbox/bin/whisper-model.bin"),
        PathBuf::from("bin/whisper-model.bin"),
    ];
    let modele = candidats_mod.into_iter().find(|p| p.exists())?;
    Some((bin, modele))
}

#[tauri::command]
fn whisper_pret(handle: tauri::AppHandle) -> bool {
    trouver_whisper(&handle).is_some()
}

// ---- Proxys automatiques : vidéo basse résolution pour aperçu fluide ----

fn dossier_proxys() -> PathBuf {
    let dir = PathBuf::from("D:/Cutbox/cache/proxys");
    let _ = std::fs::create_dir_all(&dir);
    dir
}

fn nom_proxy(source: &str) -> String {
    let base = Path::new(source)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("media");
    let hash = format!("{:x}", md5_simple(source.as_bytes()));
    format!("{}_{}_p540.mp4", sanitiser(base), &hash[..8])
}

fn md5_simple(data: &[u8]) -> u64 {
    // Hash maison rapide (non cryptographique, suffisant pour un nom de fichier).
    let mut h: u64 = 0xcbf29ce484222325;
    for &b in data { h = h.wrapping_mul(0x100000001b3) ^ (b as u64); }
    h
}

#[tauri::command]
fn proxy_chemin(source: String) -> String {
    dossier_proxys().join(nom_proxy(&source)).to_string_lossy().into_owned()
}

#[tauri::command]
fn proxy_existe(source: String) -> bool {
    dossier_proxys().join(nom_proxy(&source)).exists()
}

#[tauri::command]
async fn creer_proxy(
    handle: tauri::AppHandle,
    source: String,
    hauteur: Option<u32>,
    fps: Option<u32>,
    debit: Option<String>,
) -> Result<String, String> {
    let h = hauteur.unwrap_or(540);
    let f = fps.unwrap_or(24);
    let d = debit.unwrap_or_else(|| "800k".into());
    let dest = dossier_proxys().join(format!("{}", nom_proxy_p(&source, h)));
    if dest.exists() { return Ok(dest.to_string_lossy().into_owned()); }
    let ffmpeg = trouver_ffmpeg(&handle)?;
    let vf = format!("scale=-2:{},fps={}", h, f);
    let out = Command::new(&ffmpeg)
        .args(["-y", "-i"]).arg(&source)
        .args(["-vf", &vf])
        .args(["-c:v", "libopenh264", "-b:v", &d])
        .args(["-c:a", "aac", "-b:a", "96k"])
        .args(["-movflags", "+faststart"])
        .arg(&dest)
        .output()
        .map_err(|e| format!("FFmpeg proxy : {e}"))?;
    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr);
        return Err(format!("FFmpeg proxy : {}", err.lines().last().unwrap_or("echec")));
    }
    Ok(dest.to_string_lossy().into_owned())
}

fn nom_proxy_p(source: &str, hauteur: u32) -> String {
    let base = Path::new(source)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("media");
    let hash = format!("{:x}", md5_simple(source.as_bytes()));
    format!("{}_{}_p{}.mp4", sanitiser(base), &hash[..8], hauteur)
}

#[tauri::command]
async fn detecter_scenes(handle: tauri::AppHandle, source: String, seuil: f32) -> Result<Vec<f64>, String> {
    let ffmpeg = trouver_ffmpeg(&handle)?;
    let s = seuil.max(0.1).min(0.9);
    // Filtre scdet : sort "scene_score" sur stderr quand un changement > seuil.
    let output = Command::new(&ffmpeg)
        .args(["-i"]).arg(&source)
        .args(["-vf", &format!("select='gt(scene,{})',showinfo", s)])
        .args(["-f", "null", "-"])
        .output()
        .map_err(|e| format!("FFmpeg scdet : {e}"))?;
    let err = String::from_utf8_lossy(&output.stderr);
    let mut timestamps = Vec::new();
    for ligne in err.lines() {
        if ligne.contains("pts_time:") {
            if let Some(idx) = ligne.find("pts_time:") {
                let reste = &ligne[idx + "pts_time:".len()..];
                let t: String = reste.chars().take_while(|c| c.is_ascii_digit() || *c == '.').collect();
                if let Ok(v) = t.parse::<f64>() { timestamps.push(v); }
            }
        }
    }
    Ok(timestamps)
}

#[tauri::command]
async fn nettoyer_audio(handle: tauri::AppHandle, source: String) -> Result<String, String> {
    let ffmpeg = trouver_ffmpeg(&handle)?;
    let tmp = std::env::temp_dir().join(format!("cutbox_clean_{}.wav", std::process::id()));
    let output = Command::new(&ffmpeg)
        .args(["-y", "-i"]).arg(&source)
        // afftdn : débruitage simple ; highpass : coupe basses fréquences < 60Hz ;
        // dynaudnorm : normalise le niveau sonore de façon douce.
        .args(["-af", "highpass=f=60,afftdn=nf=-25,dynaudnorm"])
        .args(["-c:a", "pcm_s16le"])
        .arg(&tmp)
        .output()
        .map_err(|e| format!("FFmpeg nettoyer : {e}"))?;
    if !output.status.success() {
        let err = String::from_utf8_lossy(&output.stderr);
        return Err(format!("FFmpeg nettoyer : {}", err.lines().last().unwrap_or("echec")));
    }
    Ok(tmp.to_string_lossy().into_owned())
}

#[tauri::command]
fn ouvrir_dossier(chemin: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        Command::new("explorer.exe").arg(&chemin).spawn()
            .map_err(|e| format!("Explorer : {e}"))?;
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = chemin;
    }
    Ok(())
}

// ---- Bibliotheque en ligne : cache local ----

fn dossier_cache() -> PathBuf {
    let dir = PathBuf::from("D:/Cutbox/cache");
    let _ = std::fs::create_dir_all(&dir);
    dir
}

#[tauri::command]
fn chemin_cache() -> String {
    dossier_cache().to_string_lossy().into_owned()
}

#[tauri::command]
async fn telecharger_vers_cache(url: String, nom_fichier: String) -> Result<String, String> {
    let dest = dossier_cache().join(sanitiser(&nom_fichier));
    if dest.exists() {
        return Ok(dest.to_string_lossy().into_owned());
    }
    // On délègue le téléchargement au webview (via fetch côté JS), mais on peut
    // aussi utiliser curl.exe de Windows en secours.
    let temp = dest.with_extension("tmp");
    let out = Command::new("curl.exe")
        .args(["-L", "-s", "--fail", "-o"])
        .arg(&temp)
        .arg(&url)
        .output()
        .map_err(|e| format!("curl : {e}"))?;
    if !out.status.success() {
        let _ = std::fs::remove_file(&temp);
        return Err(format!("Echec telechargement : {}", String::from_utf8_lossy(&out.stderr)));
    }
    std::fs::rename(&temp, &dest).map_err(|e| e.to_string())?;
    Ok(dest.to_string_lossy().into_owned())
}

#[tauri::command]
fn taille_cache() -> u64 {
    let d = dossier_cache();
    let mut total = 0u64;
    if let Ok(iter) = std::fs::read_dir(&d) {
        for e in iter.flatten() {
            if let Ok(m) = e.metadata() { total += m.len(); }
        }
    }
    total
}

#[tauri::command]
fn vider_cache(garder: Vec<String>) -> Result<u64, String> {
    let d = dossier_cache();
    let garder: std::collections::HashSet<String> = garder.into_iter().collect();
    let mut libere = 0u64;
    for e in std::fs::read_dir(&d).map_err(|e| e.to_string())?.flatten() {
        let p = e.path();
        let nom = p.file_name().and_then(|n| n.to_str()).unwrap_or("").to_string();
        if garder.contains(&nom) { continue; }
        if let Ok(m) = e.metadata() { libere += m.len(); }
        let _ = std::fs::remove_file(&p);
    }
    Ok(libere)
}

fn sanitiser(nom: &str) -> String {
    nom.chars().map(|c| match c {
        '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '_',
        c => c,
    }).collect()
}

#[tauri::command]
fn extraire_audio_wav(
    handle: tauri::AppHandle,
    source: String,
    debut_ms: u64,
    duree_ms: u64,
) -> Result<String, String> {
    let ffmpeg = trouver_ffmpeg(&handle)?;
    let tmp = std::env::temp_dir().join(format!("cutbox_wav_{}_{}.wav", std::process::id(), debut_ms));
    let out = Command::new(&ffmpeg)
        .args(["-y", "-ss"]).arg(format!("{}ms", debut_ms))
        .args(["-i"]).arg(&source)
        .args(["-t"]).arg(format!("{}ms", duree_ms))
        .args(["-vn", "-ac", "1", "-ar", "16000", "-f", "wav"])
        .arg(&tmp)
        .output()
        .map_err(|e| format!("FFmpeg wav : {e}"))?;
    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr);
        return Err(format!("FFmpeg wav : {}", err.lines().last().unwrap_or("echec")));
    }
    Ok(tmp.to_string_lossy().into_owned())
}

#[tauri::command]
fn transcrire_local(
    handle: tauri::AppHandle,
    wav: String,
    langue: Option<String>,
    modele: Option<String>,
) -> Result<String, String> {
    let _ = modele; // choix de modèle à brancher quand plusieurs fichiers whisper-model*.bin existent
    let (bin, modele) = trouver_whisper(&handle)
        .ok_or_else(|| "Whisper local non installe.".to_string())?;
    let sortie = PathBuf::from(&wav).with_extension("");
    let lang = langue.unwrap_or_else(|| "auto".into());
    let out = Command::new(&bin)
        .args(["-m"]).arg(&modele)
        .args(["-f"]).arg(&wav)
        .args(["-l"]).arg(&lang)
        .args(["-osrt", "-of"]).arg(&sortie)
        .output()
        .map_err(|e| format!("Whisper : {e}"))?;
    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr);
        return Err(format!("Whisper : {}", err.lines().last().unwrap_or("echec")));
    }
    let srt_path = sortie.with_extension("srt");
    let txt = std::fs::read_to_string(&srt_path)
        .map_err(|e| format!("Lecture SRT : {e}"))?;
    let _ = std::fs::remove_file(&wav);
    let _ = std::fs::remove_file(&srt_path);
    Ok(txt)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            mesurer_machine,
            exporter_simple,
            extraire_audio_wav,
            transcrire_local,
            whisper_pret,
            chemin_cache,
            telecharger_vers_cache,
            taille_cache,
            vider_cache,
            proxy_chemin,
            proxy_existe,
            creer_proxy,
            ouvrir_dossier,
            detecter_scenes,
            nettoyer_audio,
        ])
        .run(tauri::generate_context!())
        .expect("echec du lancement de Cutbox");
}

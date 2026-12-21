import { useState, useRef } from 'react';
import {
  Music,
  Film,
  Sparkles,
  Download,
  Lock,
  Unlock,
  Upload,
  Camera,
  Image as ImageIcon,
  Mic,
  Copy,
  Check,
  ExternalLink,
  MessageCircle,
  Loader2,
  Play,
  Pause,
  X,
  FileDown,
  Ticket,
  UserCheck,
  Wand2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getSongMasterUrl } from '../services/music';
import { createDefaultVouchers } from '../config/loveflixThemes';
import type { LoveflixTheme, LoveflixVoucher } from '../config/loveflixThemes';

interface AdminStudioProProps {
  songs: any[];
  memories: any[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export default function AdminStudioPro({
  songs,
  memories,
  onRefresh,
  onToast,
}: AdminStudioProProps) {
  const [studioMode, setStudioMode] = useState<'song' | 'loveflix'>('song');

  // ==================== ESTADO: CREAR CANCIÓN MANUAL (KIE.AI) ====================
  const [songTitle, setSongTitle] = useState('');
  const [songStyle, setSongStyle] = useState('');
  const [songVocal, setSongVocal] = useState<'auto' | 'm' | 'f'>('auto');
  const [songLyrics, setSongLyrics] = useState('');
  const [songTargetEmail, setSongTargetEmail] = useState('');
  const [songIsPaid, setSongIsPaid] = useState(true);

  const [generatingSong, setGeneratingSong] = useState(false);
  const [genStatusText, setGenStatusText] = useState('');
  const [genError, setGenError] = useState<string | null>(null);
  const [createdSongResult, setCreatedSongResult] = useState<{
    songId: string;
    title: string;
    isPaid: boolean;
    ownerEmail: string;
    v1Url?: string;
    v2Url?: string;
  } | null>(null);

  // Reproductor interno del estudio
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // ==================== ESTADO: CREAR LOVEFLIX MANUAL ====================
  const [lfAudioMode, setLfAudioMode] = useState<'existing' | 'upload'>('existing');
  const [lfSongId, setLfSongId] = useState<string>('');
  const [lfCustomAudioUrl, setLfCustomAudioUrl] = useState<string>('');
  const [lfCustomAudioName, setLfCustomAudioName] = useState<string>('');
  const [lfCustomSongTitle, setLfCustomSongTitle] = useState<string>('');
  const [uploadingAudio, setUploadingAudio] = useState(false);

  const [lfTheme, setLfTheme] = useState<LoveflixTheme>('christmas');
  const [lfNames, setLfNames] = useState('');
  const [lfDateText, setLfDateText] = useState('Juntos desde 2021');
  const [lfAuthor, setLfAuthor] = useState('');
  const [lfRecipient, setLfRecipient] = useState('');
  const [lfSynopsis, setLfSynopsis] = useState('');
  const [lfLyrics, setLfLyrics] = useState('');

  const [lfMainPhotoUrl, setLfMainPhotoUrl] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [lfGalleryUrls, setLfGalleryUrls] = useState<string[]>([]);
  const [uploadingGallery, setUploadingGallery] = useState(false);

  const [lfVoiceUrl, setLfVoiceUrl] = useState('');
  const [lfVoiceName, setLfVoiceName] = useState('');
  const [uploadingVoice, setUploadingVoice] = useState(false);

  const [lfVouchers, setLfVouchers] = useState<LoveflixVoucher[]>(createDefaultVouchers());
  const [lfTargetEmail, setLfTargetEmail] = useState('');
  const [lfIsPublic, setLfIsPublic] = useState(true);

  const [savingLoveflix, setSavingLoveflix] = useState(false);
  const [lfError, setLfError] = useState<string | null>(null);
  const [createdMemory, setCreatedMemory] = useState<{
    memory_id: string;
    song_id: string | null;
    names: string;
    owner_email: string;
    status: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modal rápido exclusivo Admin: Editar letra de cualquier canción o Loveflix existente
  const [editingLyricsTarget, setEditingLyricsTarget] = useState<{
    songId: string;
    label: string;
    lyrics: string;
  } | null>(null);
  const [savingLyrics, setSavingLyrics] = useState(false);

  const openLyricsEditor = (songId: string | null | undefined, label: string) => {
    if (!songId) {
      onToast('Este Loveflix no tiene una canción vinculada todavía.');
      return;
    }
    const foundSong = songs.find((s) => s.id === songId);
    setEditingLyricsTarget({
      songId,
      label,
      lyrics: foundSong?.lyrics || '',
    });
  };

  const handleSaveEditedLyrics = async () => {
    if (!editingLyricsTarget) return;
    setSavingLyrics(true);
    try {
      const { error } = await supabase.rpc('admin_update_song_lyrics', {
        p_song_id: editingLyricsTarget.songId,
        p_lyrics: editingLyricsTarget.lyrics,
      });
      if (error) throw error;
      onToast('✅ Letra actualizada y visible en el Loveflix');
      setEditingLyricsTarget(null);
      await onRefresh();
    } catch (e: any) {
      onToast(`Error guardando letra: ${e?.message || 'intenta de nuevo'}`);
    } finally {
      setSavingLyrics(false);
    }
  };

  const pollTimerRef = useRef<number | null>(null);

  // Helper: comprimir imágenes pesadas a JPEG ligero antes de subir (evita PNGs de 3MB en móvil)
  const compressImageIfNeeded = async (file: File, maxWidth = 1080): Promise<File> => {
    if (!file.type.startsWith('image/')) return file;
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const ratio = Math.min(1, maxWidth / img.width);
        const w = Math.round(img.width * ratio);
        const h = Math.round(img.height * ratio);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(file);
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) return resolve(file);
            const name = file.name.replace(/\.[^/.]+$/, '') + '.jpg';
            resolve(new File([blob], name, { type: 'image/jpeg' }));
          },
          'image/jpeg',
          0.82
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(file);
      };
      img.src = url;
    });
  };

  // Helper: subir archivo al bucket `memories` bajo carpeta privada del admin
  const uploadToMemoriesBucket = async (file: File, folder: string): Promise<string> => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Sesión expirada');
    const processedFile = file.type.startsWith('image/')
      ? await compressImageIfNeeded(file, folder === 'cover' ? 1080 : 900)
      : file;
    const ext = (processedFile.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
    const filePath = `${user.id}/studio/${folder}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const { error } = await supabase.storage
      .from('memories')
      .upload(filePath, processedFile, {
        contentType: processedFile.type || undefined,
        upsert: false,
      });
    if (error) throw new Error(error.message);
    const { data } = supabase.storage.from('memories').getPublicUrl(filePath);
    return data.publicUrl;
  };

  // Helper: descargar MP3 master directamente al celular/PC
  const handleDownloadMaster = async (songId: string, version: 1 | 2, filenameBase: string) => {
    setBusyActionId(`dl_${songId}_${version}`);
    try {
      const signedUrl = await getSongMasterUrl(songId, version);
      if (!signedUrl) {
        onToast('No se encontró el audio maestro para descargar');
        return;
      }
      const res = await fetch(signedUrl);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      const safeName = (filenameBase || 'cancion-medianaranja').replace(/[^a-zA-Z0-9áéíóúñÁÉÍÓÚÑ _-]/g, '').trim().slice(0, 40);
      a.download = `${safeName || 'cancion'}_v${version}.mp3`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
      onToast(`Descargando MP3 Versión ${version}`);
    } catch (e: any) {
      onToast(`Error al descargar: ${e?.message || 'intenta de nuevo'}`);
    } finally {
      setBusyActionId(null);
    }
  };

  // Helper: reproducir master en el estudio
  const handlePlayStudioSong = async (songId: string, version: 1 | 2 = 1) => {
    const key = `${songId}_v${version}`;
    if (playingId === key) {
      setPlayingId(null);
      setPlayingUrl(null);
      return;
    }
    setBusyActionId(`play_${key}`);
    try {
      const signed = await getSongMasterUrl(songId, version);
      if (!signed) {
        onToast('Audio no disponible todavía');
        return;
      }
      setPlayingId(key);
      setPlayingUrl(signed);
    } finally {
      setBusyActionId(null);
    }
  };

  // Helper: toggle rápido Liberar / Bloquear canción o Loveflix
  const handleToggleLock = async (targetType: 'song' | 'memory', targetId: string, unlock: boolean) => {
    setBusyActionId(`lock_${targetId}`);
    try {
      const { error } = await supabase.rpc('admin_toggle_lock', {
        p_target_type: targetType,
        p_target_id: targetId,
        p_unlock: unlock,
      });
      if (error) throw error;

      if (targetType === 'song' && createdSongResult?.songId === targetId) {
        setCreatedSongResult((prev) => (prev ? { ...prev, isPaid: unlock } : null));
      }
      if (targetType === 'memory' && createdMemory?.memory_id === targetId) {
        setCreatedMemory((prev) => (prev ? { ...prev, status: unlock ? 'paid' : 'draft' } : null));
      }

      onToast(unlock ? '🔓 Liberado (público / completo)' : '🔒 Bloqueado (modo demo / borrador)');
      await onRefresh();
    } catch (e: any) {
      onToast(`Error: ${e?.message || 'No se pudo cambiar estado'}`);
    } finally {
      setBusyActionId(null);
    }
  };

  // ==================== ACCIÓN: GENERAR CANCIÓN MANUAL EN KIE.AI ====================
  const handleAdminGenerateSong = async () => {
    setGenError(null);
    if (!songStyle.trim() || songStyle.trim().length < 3) {
      setGenError('Escribe el estilo musical o prompt de género para Suno/Kie.ai.');
      return;
    }
    if (!songLyrics.trim() || songLyrics.trim().length < 10) {
      setGenError('Pega la letra completa (con tus corchetes [Verse], [Chorus], etc.).');
      return;
    }

    setGeneratingSong(true);
    setGenStatusText('Enviando prompt maestro a Kie.ai (Suno V5)...');
    setCreatedSongResult(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Sesión expirada, vuelve a iniciar sesión.');

      const res = await fetch(`${SUPABASE_URL}/functions/v1/generate-music?action=admin_generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
          apikey: SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          title: songTitle.trim() || 'Canción Estudio Media Naranja',
          style: songStyle.trim(),
          lyrics: songLyrics.trim(),
          vocalGender: songVocal,
          targetEmail: songTargetEmail.trim(),
          isPaid: songIsPaid,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.taskId) {
        throw new Error(data?.error || 'Error iniciando generación en Kie.ai');
      }

      const taskId: string = data.taskId;
      const songId: string = data.songId;
      const ownerEmail: string = data.ownerEmail || 'ritohp@gmail.com';
      const titleUsed = songTitle.trim() || 'Canción Estudio Media Naranja';

      setGenStatusText('Componiendo 2 versiones en Suno V5 (tarda ~45 a 90 seg)...');

      // Polling cada 5 segundos hasta 3 minutos
      let attempts = 0;
      const maxAttempts = 36;

      const pollOnce = async () => {
        attempts += 1;
        try {
          const stRes = await fetch(
            `${SUPABASE_URL}/functions/v1/generate-music?action=status&taskId=${encodeURIComponent(taskId)}`,
            {
              headers: {
                Authorization: `Bearer ${session.access_token}`,
                apikey: SUPABASE_ANON_KEY,
              },
            }
          );
          const stData = await stRes.json();
          const sunoList = stData?.data?.response?.sunoData || [];

          if (Array.isArray(sunoList) && sunoList.length > 0 && sunoList[0]?.audioUrl) {
            if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;

            const v1Signed = await getSongMasterUrl(songId, 1);
            const v2Signed = sunoList.length > 1 ? await getSongMasterUrl(songId, 2) : null;

            setCreatedSongResult({
              songId,
              title: titleUsed,
              isPaid: songIsPaid,
              ownerEmail,
              v1Url: v1Signed || sunoList[0].audioUrl,
              v2Url: v2Signed || sunoList[1]?.audioUrl || undefined,
            });
            setGeneratingSong(false);
            setGenStatusText('');
            onToast('🎶 ¡Canción lista! Ya puedes escucharla y descargar el MP3.');
            await onRefresh();
            return;
          }

          if (attempts >= maxAttempts) {
            if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
            setGeneratingSong(false);
            setGenError('Tardó más de 3 min. Revisa en "Canciones Recientes" en unos segundos.');
            await onRefresh();
          } else {
            setGenStatusText(`Renderizando audio en Kie.ai... (${attempts * 5}s)`);
          }
        } catch {
          if (attempts >= maxAttempts) {
            if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
            setGeneratingSong(false);
            setGenError('Error de conexión consultando estado.');
          }
        }
      };

      pollTimerRef.current = window.setInterval(pollOnce, 5000);
    } catch (e: any) {
      setGeneratingSong(false);
      setGenStatusText('');
      setGenError(e?.message || 'No se pudo generar la canción.');
    }
  };

  // ==================== ACCIONES: SUBIDAS LOVEFLIX DESDE MÓVIL ====================
  const handleUploadCustomAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      setLfError('El audio pesa más de 25 MB. Usa un MP3 o M4A más ligero.');
      return;
    }
    setUploadingAudio(true);
    setLfError(null);
    try {
      const url = await uploadToMemoriesBucket(file, 'audio');
      setLfCustomAudioUrl(url);
      setLfCustomAudioName(file.name);
      if (!lfCustomSongTitle) {
        setLfCustomSongTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
      onToast('🎵 Audio subido correctamente');
    } catch (err: any) {
      setLfError(`Error subiendo audio: ${err?.message || 'intenta de nuevo'}`);
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setLfError(null);
    try {
      const url = await uploadToMemoriesBucket(file, 'cover');
      setLfMainPhotoUrl(url);
      onToast('📷 Foto principal subida');
    } catch (err: any) {
      setLfError(`Error subiendo portada: ${err?.message}`);
    } finally {
      setUploadingCover(false);
    }
  };

  const handleUploadGallery = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 6 - lfGalleryUrls.length);
    if (files.length === 0) return;
    setUploadingGallery(true);
    setLfError(null);
    try {
      const uploaded: string[] = [];
      for (const f of files) {
        const url = await uploadToMemoriesBucket(f, 'gallery');
        uploaded.push(url);
      }
      setLfGalleryUrls((prev) => [...prev, ...uploaded].slice(0, 6));
      onToast(`🖼️ ${uploaded.length} foto(s) agregadas a la galería`);
    } catch (err: any) {
      setLfError(`Error subiendo galería: ${err?.message}`);
    } finally {
      setUploadingGallery(false);
    }
  };

  const handleUploadVoice = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVoice(true);
    setLfError(null);
    try {
      const url = await uploadToMemoriesBucket(file, 'voice');
      setLfVoiceUrl(url);
      setLfVoiceName(file.name);
      onToast('🎙️ Nota de voz subida');
    } catch (err: any) {
      setLfError(`Error subiendo nota de voz: ${err?.message}`);
    } finally {
      setUploadingVoice(false);
    }
  };

  // ==================== ACCIÓN: GUARDAR LOVEFLIX MANUAL ====================
  const handleCreateManualLoveflix = async () => {
    setLfError(null);
    if (!lfNames.trim()) {
      setLfError('Escribe los nombres de la pareja (ej. Sofía & Andrés).');
      return;
    }
    if (lfAudioMode === 'existing' && !lfSongId) {
      setLfError('Selecciona una canción existente o cambia a "Subir audio desde celular".');
      return;
    }
    if (lfAudioMode === 'upload' && !lfCustomAudioUrl) {
      setLfError('Sube el archivo MP3/M4A desde tu celular antes de guardar.');
      return;
    }

    setSavingLoveflix(true);
    try {
      const { data, error } = await supabase.rpc('admin_create_manual_loveflix', {
        p_names: lfNames.trim(),
        p_date_text: lfDateText.trim(),
        p_synopsis: lfSynopsis.trim(),
        p_theme: lfTheme,
        p_main_photo_url: lfMainPhotoUrl || null,
        p_gallery_photos_urls: lfGalleryUrls,
        p_vouchers: lfVouchers,
        p_voice_note_url: lfVoiceUrl || null,
        p_author_name: lfAuthor.trim(),
        p_recipient_name: lfRecipient.trim(),
        p_song_id: lfAudioMode === 'existing' ? lfSongId : null,
        p_custom_audio_url: lfAudioMode === 'upload' ? lfCustomAudioUrl : null,
        p_custom_song_title: lfCustomSongTitle.trim() || lfNames.trim(),
        p_target_email: lfTargetEmail.trim() || null,
        p_is_public: lfIsPublic,
        p_custom_lyrics: lfLyrics.trim(),
      });

      if (error) throw error;

      setCreatedMemory({
        memory_id: data.memory_id,
        song_id: data.song_id,
        names: lfNames.trim(),
        owner_email: data.owner_email,
        status: data.status,
      });
      onToast('🎬 ¡Loveflix creado! Listo para ver, compartir o descargar PDF.');
      await onRefresh();
    } catch (e: any) {
      setLfError(e?.message || 'Error creando Loveflix');
    } finally {
      setSavingLoveflix(false);
    }
  };

  const copyLink = (url: string, idKey: string) => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(idKey);
    onToast('🔗 Enlace copiado al portapapeles');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const completedSongs = songs.filter((s) => s.status === 'completed' || s.audio_url || s.demo_url);

  return (
    <div className="space-y-4">
      {/* Selector Principal de 2 Modos (Mobile-First) */}
      <div className="grid grid-cols-2 gap-2 bg-zinc-900/90 p-1.5 rounded-2xl border border-zinc-800">
        <button
          type="button"
          onClick={() => setStudioMode('song')}
          className={`py-3 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer ${
            studioMode === 'song'
              ? 'bg-gradient-to-r from-naranja-500 to-rose-600 text-white shadow-lg'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Music size={15} />
          <span>Crear Canción</span>
        </button>
        <button
          type="button"
          onClick={() => setStudioMode('loveflix')}
          className={`py-3 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer ${
            studioMode === 'loveflix'
              ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white shadow-lg'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Film size={15} />
          <span>Crear Loveflix</span>
        </button>
      </div>

      {/* Reproductor compacto interno del estudio */}
      {playingUrl && (
        <div className="bg-zinc-900 border border-amber-500/40 rounded-2xl p-3 flex items-center gap-2.5">
          <audio src={playingUrl} controls autoPlay className="flex-1 h-9" />
          <button
            type="button"
            onClick={() => {
              setPlayingId(null);
              setPlayingUrl(null);
            }}
            className="p-2 rounded-xl bg-zinc-800 text-zinc-300 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODO 1: CREAR CANCIÓN MANUAL DIRECTO EN SUNO / KIE.AI             */}
      {/* ================================================================= */}
      {studioMode === 'song' && (
        <div className="space-y-4">
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-4">
            <div>
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                <Wand2 size={16} className="text-amber-400" />
                Estudio Manual Kie.ai (Suno V5)
              </h2>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Pega tu letra y etiquetas de Suno tal cual (<code className="text-amber-300">[Verse]</code>, <code className="text-amber-300">[Chorus]</code>). Exclusivo Admin.
              </p>
            </div>

            {genError && (
              <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-200 font-semibold">
                ⚠️ {genError}
              </div>
            )}

            {/* Título */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Título de la canción
              </label>
              <input
                type="text"
                value={songTitle}
                onChange={(e) => setSongTitle(e.target.value)}
                placeholder="Ej. Nuestra Navidad Juntos"
                className="w-full px-3.5 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder-zinc-600 focus:border-naranja-500 outline-none"
              />
            </div>

            {/* Prompt de Estilo */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Prompt de Estilo Musical (Suno / Kie.ai)
              </label>
              <textarea
                rows={2}
                value={songStyle}
                onChange={(e) => setSongStyle(e.target.value)}
                placeholder="Ej. Romantic regional mexicano ballad, warm acoustic guitar, soft accordion, emotional heartfelt male vocal, 85 bpm"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-600 focus:border-naranja-500 outline-none resize-y"
              />
            </div>

            {/* Selector de Voz */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Voz principal
              </label>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { id: 'auto', label: '✨ Auto' },
                  { id: 'm', label: '🎤 Hombre' },
                  { id: 'f', label: '🎙️ Mujer' },
                ] as const).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSongVocal(v.id)}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      songVocal === v.id
                        ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Letra completa con tags */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Letra completa + Instrucciones Suno
                </label>
                <span className="text-[10px] text-zinc-500 font-mono">
                  {songLyrics.length} / 5000
                </span>
              </div>
              <textarea
                rows={9}
                value={songLyrics}
                onChange={(e) => setSongLyrics(e.target.value)}
                placeholder={"[Intro - Soft acoustic guitar]\n\n[Verse 1]\nPega aquí tu letra completa tal cual la generaste...\n\n[Chorus]\n..."}
                className="w-full px-3.5 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-600 focus:border-naranja-500 outline-none font-mono leading-relaxed"
              />
            </div>

            {/* Opciones de asignación y candado */}
            <div className="bg-zinc-950 border border-zinc-800/90 rounded-xl p-3.5 space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <UserCheck size={12} className="text-sky-400" />
                  Asignar a correo de cliente (Opcional)
                </label>
                <input
                  type="email"
                  value={songTargetEmail}
                  onChange={(e) => setSongTargetEmail(e.target.value)}
                  placeholder="Vacío = guardar en tu cuenta admin (para Demos)"
                  className="w-full px-3 py-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white placeholder-zinc-600 focus:border-sky-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSongIsPaid(true)}
                  className={`py-2.5 px-2 rounded-xl text-[11px] font-black border flex items-center justify-center gap-1.5 cursor-pointer ${
                    songIsPaid
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <Unlock size={13} /> Liberada (Completa)
                </button>
                <button
                  type="button"
                  onClick={() => setSongIsPaid(false)}
                  className={`py-2.5 px-2 rounded-xl text-[11px] font-black border flex items-center justify-center gap-1.5 cursor-pointer ${
                    !songIsPaid
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <Lock size={13} /> Bloqueada (Demo 90s)
                </button>
              </div>
            </div>

            {/* Botón Generar */}
            <button
              type="button"
              disabled={generatingSong}
              onClick={handleAdminGenerateSong}
              className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-naranja-500 via-rose-500 to-red-600 text-white font-black text-xs uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 disabled:opacity-60 active:scale-[0.98] transition cursor-pointer"
            >
              {generatingSong ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>{genStatusText || 'Generando...'}</span>
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  <span>Generar Canción en Kie.ai</span>
                </>
              )}
            </button>
          </div>

          {/* Resultado Inmediato de la Canción Recién Generada */}
          {createdSongResult && (
            <div className="bg-emerald-950/30 border-2 border-emerald-500/50 rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase text-emerald-300">
                    ✅ Canción generada y guardada
                  </span>
                  <h3 className="text-base font-black text-white">{createdSongResult.title}</h3>
                  <p className="text-[11px] text-zinc-400">
                    Cuenta: {createdSongResult.ownerEmail} · {createdSongResult.isPaid ? '🔓 Liberada' : '🔒 Bloqueada (Demo 90s)'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleLock('song', createdSongResult.songId, !createdSongResult.isPaid)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 flex items-center gap-1 cursor-pointer ${
                    createdSongResult.isPaid
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-emerald-500 text-black'
                  }`}
                >
                  {createdSongResult.isPaid ? <Lock size={12} /> : <Unlock size={12} />}
                  {createdSongResult.isPaid ? 'Bloquear' : 'Liberar'}
                </button>
              </div>

              {/* Versiones 1 y 2 con Descarga Directa MP3 */}
              <div className="space-y-2">
                {createdSongResult.v1Url && (
                  <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-300">🎵 Versión 1 (Master)</span>
                      <button
                        type="button"
                        disabled={busyActionId === `dl_${createdSongResult.songId}_1`}
                        onClick={() => handleDownloadMaster(createdSongResult.songId, 1, createdSongResult.title)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 text-black text-[11px] font-black flex items-center gap-1 cursor-pointer"
                      >
                        <Download size={12} /> Descargar MP3
                      </button>
                    </div>
                    <audio src={createdSongResult.v1Url} controls className="w-full h-9" />
                  </div>
                )}

                {createdSongResult.v2Url && (
                  <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-300">🎵 Versión 2 (Master)</span>
                      <button
                        type="button"
                        disabled={busyActionId === `dl_${createdSongResult.songId}_2`}
                        onClick={() => handleDownloadMaster(createdSongResult.songId, 2, createdSongResult.title)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 text-black text-[11px] font-black flex items-center gap-1 cursor-pointer"
                      >
                        <Download size={12} /> Descargar MP3
                      </button>
                    </div>
                    <audio src={createdSongResult.v2Url} controls className="w-full h-9" />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setLfAudioMode('existing');
                    setLfSongId(createdSongResult.songId);
                    setStudioMode('loveflix');
                  }}
                  className="py-2.5 px-3 rounded-xl bg-rose-600 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Film size={14} /> Usar en Loveflix
                </button>
                <button
                  type="button"
                  onClick={() =>
                    copyLink(`https://www.medianaranja.mx/cancion/${createdSongResult.songId}`, createdSongResult.songId)
                  }
                  className="py-2.5 px-3 rounded-xl bg-zinc-800 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedId === createdSongResult.songId ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  Copiar Link
                </button>
              </div>
            </div>
          )}

          {/* Lista Rápida: Últimas Canciones (Descarga MP3 + Candado 1 toque) */}
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-zinc-300">
              🎧 Canciones Recientes (Descarga & Candado)
            </h3>
            <div className="space-y-2">
              {completedSongs.slice(0, 10).map((s) => (
                <div key={s.id} className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-white truncate">{s.title || 'Sin título'}</p>
                      <p className="text-[10px] text-zinc-500">
                        {s.is_paid ? '🔓 Liberada' : '🔒 Bloqueada (Demo 90s)'}
                        {s.form_data?.source === 'admin_studio' ? ' · 🎛️ Estudio' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyActionId === `lock_${s.id}`}
                      onClick={() => handleToggleLock('song', s.id, !s.is_paid)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-black shrink-0 flex items-center gap-1 cursor-pointer ${
                        s.is_paid
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      {s.is_paid ? <Lock size={11} /> : <Unlock size={11} />}
                      {s.is_paid ? 'Bloquear' : 'Liberar'}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handlePlayStudioSong(s.id, 1)}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-800 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {playingId === `${s.id}_v1` ? <Pause size={11} /> : <Play size={11} />} V1
                    </button>
                    <button
                      type="button"
                      disabled={busyActionId === `dl_${s.id}_1`}
                      onClick={() => handleDownloadMaster(s.id, 1, s.title)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Download size={11} /> MP3 V1
                    </button>
                    {s.form_data?.version2?.audio_url && (
                      <button
                        type="button"
                        disabled={busyActionId === `dl_${s.id}_2`}
                        onClick={() => handleDownloadMaster(s.id, 2, s.title)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/20 text-emerald-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Download size={11} /> MP3 V2
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openLyricsEditor(s.id, s.title || 'Canción')}
                      className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-500/30 text-sky-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      📝 Letra
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLfAudioMode('existing');
                        setLfSongId(s.id);
                        setStudioMode('loveflix');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/30 text-rose-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Film size={11} /> Loveflix
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODO 2: CREAR LOVEFLIX MANUAL DESDE CERO (MOBILE-FIRST)           */}
      {/* ================================================================= */}
      {studioMode === 'loveflix' && (
        <div className="space-y-4">
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-4">
            <div>
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                <Film size={16} className="text-rose-400" />
                Crear Loveflix desde Cero (Demos o Clientes)
              </h2>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Sube fotos y canción directo desde tu celular, edita los 3 vales y obtén link público + PDF con QR al instante.
              </p>
            </div>

            {lfError && (
              <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-200 font-semibold">
                ⚠️ {lfError}
              </div>
            )}

            {/* 1. Canción de fondo */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-2.5">
              <p className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                1. Canción del Loveflix
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLfAudioMode('existing')}
                  className={`py-2 px-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    lfAudioMode === 'existing'
                      ? 'bg-naranja-500/20 border-naranja-400 text-naranja-200'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  }`}
                >
                  🎵 Elegir generada
                </button>
                <button
                  type="button"
                  onClick={() => setLfAudioMode('upload')}
                  className={`py-2 px-2 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    lfAudioMode === 'upload'
                      ? 'bg-naranja-500/20 border-naranja-400 text-naranja-200'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  }`}
                >
                  📤 Subir MP3 celular
                </button>
              </div>

              {lfAudioMode === 'existing' ? (
                <select
                  value={lfSongId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setLfSongId(id);
                    const found = completedSongs.find((s) => s.id === id);
                    if (found?.lyrics && !lfLyrics.trim()) {
                      setLfLyrics(found.lyrics);
                    }
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-white outline-none"
                >
                  <option value="">-- Selecciona una canción --</option>
                  {completedSongs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title || 'Sin título'} {s.is_paid ? '(Liberada)' : '(Demo)'}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="space-y-2">
                  <label className="w-full py-3 px-3 rounded-xl border border-dashed border-amber-400/50 bg-amber-500/5 text-amber-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
                    {uploadingAudio ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                    <span>{lfCustomAudioName ? `✅ ${lfCustomAudioName}` : 'Tocar para subir MP3 / M4A / WAV'}</span>
                    <input
                      type="file"
                      accept="audio/*,.mp3,.m4a,.wav"
                      onChange={handleUploadCustomAudio}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={lfCustomSongTitle}
                    onChange={(e) => setLfCustomSongTitle(e.target.value)}
                    placeholder="Nombre de la canción (ej. Nuestra Historia)"
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white placeholder-zinc-500 outline-none"
                  />
                </div>
              )}
            </div>

            {/* 2. Tema y Textos */}
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLfTheme('christmas')}
                  className={`py-2.5 rounded-xl text-xs font-black border cursor-pointer ${
                    lfTheme === 'christmas'
                      ? 'bg-red-950/70 border-amber-400 text-amber-200'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  🎄 Navidad 2026
                </button>
                <button
                  type="button"
                  onClick={() => setLfTheme('classic')}
                  className={`py-2.5 rounded-xl text-xs font-black border cursor-pointer ${
                    lfTheme === 'classic'
                      ? 'bg-zinc-800 border-rose-500 text-rose-200'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  🎬 Clásico Loveflix
                </button>
              </div>

              <input
                type="text"
                value={lfNames}
                onChange={(e) => setLfNames(e.target.value)}
                placeholder="Nombres de la pareja (Ej. Sofía & Andrés) *"
                className="w-full px-3.5 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder-zinc-600 focus:border-rose-500 outline-none"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={lfDateText}
                  onChange={(e) => setLfDateText(e.target.value)}
                  placeholder="Ej. Juntos desde 2021"
                  className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-600 outline-none"
                />
                <input
                  type="text"
                  value={lfAuthor}
                  onChange={(e) => setLfAuthor(e.target.value)}
                  placeholder="De parte de (Autor)"
                  className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-600 outline-none"
                />
              </div>

              <input
                type="text"
                value={lfRecipient}
                onChange={(e) => setLfRecipient(e.target.value)}
                placeholder="Para (Nombre destinatario)"
                className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-600 outline-none"
              />

              <textarea
                rows={3}
                value={lfSynopsis}
                onChange={(e) => setLfSynopsis(e.target.value)}
                placeholder="Sinopsis romántica de su historia..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-600 outline-none"
              />

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Letra de la canción (se mostrará dentro del Loveflix)
                </label>
                <textarea
                  rows={6}
                  value={lfLyrics}
                  onChange={(e) => setLfLyrics(e.target.value)}
                  placeholder="Pega aquí la letra completa de la canción para que la pareja pueda leerla mientras la escucha..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-600 focus:border-rose-500 outline-none leading-relaxed"
                />
              </div>
            </div>

            {/* 3. Fotos (Portada + Galería) */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-3">
              <p className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                2. Fotos desde tu celular
              </p>

              <div className="flex items-center gap-3">
                {lfMainPhotoUrl && (
                  <img
                    src={lfMainPhotoUrl}
                    alt="Portada"
                    className="w-16 h-20 rounded-xl object-cover border border-amber-400/50 shrink-0"
                  />
                )}
                <label className="flex-1 py-3 px-3 rounded-xl border border-dashed border-zinc-700 bg-zinc-900 text-xs font-bold text-zinc-200 flex items-center justify-center gap-2 cursor-pointer">
                  {uploadingCover ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} className="text-amber-400" />}
                  <span>{lfMainPhotoUrl ? 'Cambiar foto principal' : 'Subir foto principal (Portada)'}</span>
                  <input type="file" accept="image/*" onChange={handleUploadCover} className="hidden" />
                </label>
              </div>

              <div className="space-y-2">
                <label className="w-full py-2.5 px-3 rounded-xl border border-dashed border-zinc-700 bg-zinc-900 text-xs font-bold text-zinc-300 flex items-center justify-center gap-2 cursor-pointer">
                  {uploadingGallery ? <Loader2 size={14} className="animate-spin" /> : <ImageIcon size={14} className="text-rose-400" />}
                  <span>Agregar fotos de galería ({lfGalleryUrls.length}/6)</span>
                  <input type="file" accept="image/*" multiple onChange={handleUploadGallery} className="hidden" />
                </label>
                {lfGalleryUrls.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {lfGalleryUrls.map((url, idx) => (
                      <div key={url + idx} className="relative aspect-square rounded-lg overflow-hidden border border-zinc-800">
                        <img src={url} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setLfGalleryUrls((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 p-1 rounded-full bg-black/80 text-white"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Nota de voz opcional */}
              <div className="flex items-center gap-2">
                <label className="flex-1 py-2.5 px-3 rounded-xl border border-zinc-800 bg-zinc-900 text-[11px] font-bold text-zinc-300 flex items-center justify-center gap-1.5 cursor-pointer">
                  {uploadingVoice ? <Loader2 size={13} className="animate-spin" /> : <Mic size={13} className="text-emerald-400" />}
                  <span>{lfVoiceName ? `🎙️ ${lfVoiceName}` : 'Subir nota de voz (Opcional)'}</span>
                  <input type="file" accept="audio/*" onChange={handleUploadVoice} className="hidden" />
                </label>
                {lfVoiceUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setLfVoiceUrl('');
                      setLfVoiceName('');
                    }}
                    className="p-2.5 rounded-xl bg-zinc-800 text-zinc-400"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* 4. 3 Vales Editables */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-2">
              <p className="text-[11px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Ticket size={13} /> 3. Vales de Promesas (Editables)
              </p>
              {lfVouchers.map((v, idx) => (
                <div key={v.id} className="flex items-center gap-2">
                  <span className="text-base shrink-0">{v.icon}</span>
                  <input
                    type="text"
                    value={v.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLfVouchers((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, title: val } : item))
                      );
                    }}
                    className="flex-1 px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white outline-none"
                  />
                </div>
              ))}
            </div>

            {/* 5. Asignación y Estado Público / Bloqueado */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <UserCheck size={12} className="text-sky-400" />
                  Vincular a correo de cliente (Opcional)
                </label>
                <input
                  type="email"
                  value={lfTargetEmail}
                  onChange={(e) => setLfTargetEmail(e.target.value)}
                  placeholder="Vacío = Demo público de Admin (para anuncios o muestras)"
                  className="w-full px-3 py-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white placeholder-zinc-600 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLfIsPublic(true)}
                  className={`py-2.5 px-2 rounded-xl text-[11px] font-black border flex items-center justify-center gap-1.5 cursor-pointer ${
                    lfIsPublic
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <Unlock size={13} /> Público / Liberado
                </button>
                <button
                  type="button"
                  onClick={() => setLfIsPublic(false)}
                  className={`py-2.5 px-2 rounded-xl text-[11px] font-black border flex items-center justify-center gap-1.5 cursor-pointer ${
                    !lfIsPublic
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <Lock size={13} /> Bloqueado (Borrador)
                </button>
              </div>
            </div>

            {/* Botón Guardar Loveflix */}
            <button
              type="button"
              disabled={savingLoveflix}
              onClick={handleCreateManualLoveflix}
              className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-rose-600 via-red-600 to-amber-500 text-white font-black text-xs uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 disabled:opacity-60 active:scale-[0.98] transition cursor-pointer"
            >
              {savingLoveflix ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Creando Loveflix...</span>
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  <span>Guardar y Crear Loveflix</span>
                </>
              )}
            </button>
          </div>

          {/* Tarjeta de Entrega Inmediata del Loveflix Recién Creado */}
          {createdMemory && (
            <div className="bg-emerald-950/30 border-2 border-emerald-500/50 rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase text-emerald-300">
                    🎬 ¡Loveflix creado con éxito!
                  </span>
                  <h3 className="text-base font-black text-white">{createdMemory.names}</h3>
                  <p className="text-[11px] text-zinc-400">
                    Dueño: {createdMemory.owner_email} · {createdMemory.status === 'paid' ? '🔓 Público / Liberado' : '🔒 Bloqueado'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleLock('memory', createdMemory.memory_id, createdMemory.status !== 'paid')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 flex items-center gap-1 cursor-pointer ${
                    createdMemory.status === 'paid'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-emerald-500 text-black'
                  }`}
                >
                  {createdMemory.status === 'paid' ? <Lock size={12} /> : <Unlock size={12} />}
                  {createdMemory.status === 'paid' ? 'Bloquear' : 'Liberar'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    copyLink(`https://www.medianaranja.mx/escuchar/${createdMemory.memory_id}`, createdMemory.memory_id)
                  }
                  className="py-2.5 px-3 rounded-xl bg-zinc-800 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedId === createdMemory.memory_id ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  Copiar Link
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `🎄✨ ¡Mira este Loveflix personalizado de ${createdMemory.names}!\nhttps://www.medianaranja.mx/escuchar/${createdMemory.memory_id}`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2.5 px-3 rounded-xl bg-emerald-600 text-white text-xs font-black flex items-center justify-center gap-1.5"
                >
                  <MessageCircle size={14} /> WhatsApp
                </a>
                <a
                  href={`/escuchar/${createdMemory.memory_id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2.5 px-3 rounded-xl bg-rose-600 text-white text-xs font-black flex items-center justify-center gap-1.5"
                >
                  <ExternalLink size={14} /> Ver Loveflix
                </a>
                <a
                  href={`/personalizar-cuadro/${createdMemory.memory_id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2.5 px-3 rounded-xl bg-amber-400 text-black text-xs font-black flex items-center justify-center gap-1.5"
                >
                  <FileDown size={14} /> PDF / Editar
                </a>
              </div>
            </div>
          )}

          {/* Lista Rápida de Loveflix para Bloquear / Liberar / Compartir */}
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-zinc-300">
              🎬 Loveflix Recientes (Control Rápido)
            </h3>
            <div className="space-y-2">
              {memories.slice(0, 8).map((m) => {
                const isUnlocked = ['paid', 'in_production', 'shipped', 'delivered'].includes(m.status);
                const publicUrl = `https://www.medianaranja.mx/escuchar/${m.id}`;
                return (
                  <div key={m.id} className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-black text-white truncate">{m.names || 'Sin nombre'}</p>
                        <p className="text-[10px] text-zinc-500">
                          {isUnlocked ? '🔓 Público / Liberado' : '🔒 Bloqueado (Borrador)'} · {m.theme === 'christmas' ? '🎄 Navidad' : '🎬 Clásico'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyActionId === `lock_${m.id}`}
                        onClick={() => handleToggleLock('memory', m.id, !isUnlocked)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black shrink-0 flex items-center gap-1 cursor-pointer ${
                          isUnlocked
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        {isUnlocked ? <Lock size={11} /> : <Unlock size={11} />}
                        {isUnlocked ? 'Bloquear' : 'Liberar'}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyLink(publicUrl, m.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-800 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === m.id ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />} Link
                      </button>
                      <a
                        href={`/escuchar/${m.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/30 text-rose-300 text-[10px] font-bold flex items-center gap-1"
                      >
                        <ExternalLink size={11} /> Ver
                      </a>
                      <a
                        href={`/personalizar-cuadro/${m.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-amber-400/20 border border-amber-400/30 text-amber-300 text-[10px] font-bold flex items-center gap-1"
                      >
                        <FileDown size={11} /> PDF / Editar
                      </a>
                      <button
                        type="button"
                        onClick={() => openLyricsEditor(m.song_id, m.names || 'Loveflix')}
                        className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-500/30 text-sky-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        📝 Letra
                      </button>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(`🎄✨ ¡Mira tu Loveflix de ${m.names}!\n${publicUrl}`)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold flex items-center gap-1"
                      >
                        <MessageCircle size={11} /> WhatsApp
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal Rápido Exclusivo Admin: Editar / Pegar Letra */}
      {editingLyricsTarget && (
        <div className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-700 rounded-2xl p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-sky-400">
                  📝 Editar Letra (Solo Admin)
                </p>
                <h3 className="text-sm font-black text-white truncate">{editingLyricsTarget.label}</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingLyricsTarget(null)}
                className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <textarea
              rows={10}
              value={editingLyricsTarget.lyrics}
              onChange={(e) =>
                setEditingLyricsTarget((prev) => (prev ? { ...prev, lyrics: e.target.value } : null))
              }
              placeholder="Pega aquí la letra completa que aparecerá dentro del Loveflix..."
              className="w-full px-3.5 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-600 focus:border-sky-500 outline-none leading-relaxed"
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEditingLyricsTarget(null)}
                className="py-3 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={savingLyrics}
                onClick={handleSaveEditedLyrics}
                className="py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-black text-xs font-black flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {savingLyrics ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                <span>Guardar Letra</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

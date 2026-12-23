import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Music, Sparkles, BookOpen, User, Users, Heart, Baby, Mic, Target, CalendarDays, Lock, ArrowLeft, RefreshCw, CheckCircle2, ExternalLink, Loader2, Camera, Image as ImageIcon } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { generateLyrics, generateInterviewQuestions, cleanStylePrompt, generateDetailsPrompt, generateInfographicData } from '../services/ai';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { getStripeCheckoutUrl, recordPendingCheckout } from '../config/payments';
import { trackFunnelEvent } from '../lib/tracking';
import NaranjinCoach from '../components/NaranjinCoach';



export default function CreateSong() {
  const navigate = useNavigate();
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [tokens, setTokens] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Recuperar borrador si existe
  const savedDraft = localStorage.getItem('mn_draft_song');
  const parsedDraft = savedDraft ? JSON.parse(savedDraft) : null;

  // Adaptar estructura antigua (donde las propiedades del formulario estaban en la raíz)
  const isOldDraft = parsedDraft && !parsedDraft.formData && parsedDraft.category;
  const draftData = isOldDraft ? { formData: parsedDraft } : parsedDraft;

  // Determinar si el borrador guardado tiene progreso real
  const hasSavedProgress = !!(draftData && (
    (draftData.step && draftData.step > 1) ||
    (draftData.initialContext && draftData.initialContext.trim() !== '') ||
    (draftData.formData?.nombreDestinatario && draftData.formData.nombreDestinatario.trim() !== '') ||
    (draftData.formData?.specificDetails && draftData.formData.specificDetails.trim() !== '') ||
    (draftData.lyrics && draftData.lyrics.trim() !== '')
  ));

  const isRecoverMode = new URLSearchParams(window.location.search).get('recuperar') === '1';

  const [step, setStep] = useState(() => {
    if (isRecoverMode && draftData?.lyrics && draftData.lyrics.trim() !== '') return 2;
    return draftData?.step || 1;
  }); 
  const [lyrics, setLyrics] = useState(draftData?.lyrics || '');
  const [autoGenerateAfterAuth, setAutoGenerateAfterAuth] = useState(false);
  const draftSyncedRef = useRef(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [currentSongId, setCurrentSongId] = useState<string | null>(draftData?.currentSongId || null);
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioUrl2, setAudioUrl2] = useState<string | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<1 | 2>(1);
  const [generationStatus, setGenerationStatus] = useState<'idle' | 'generating' | 'completed' | 'error'>('idle');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [usePasswordLogin, setUsePasswordLogin] = useState(false);
  const [isLoginLoading, setIsLoginLoading] = useState(false);

  // NUEVO: Tipo de embudo por el que entra el usuario (CRO)
  const [landingFlow, setLandingFlow] = useState<'standard' | 'direct-papa'>(() => {
    if (draftData?.landingFlow) return draftData.landingFlow;
    const params = new URLSearchParams(window.location.search);
    const urlFlow = params.get('flow') || params.get('c');
    const urlCategory = params.get('category');
    if (urlFlow === 'papa' || urlCategory === 'papa') {
      return 'direct-papa';
    }
    return 'standard';
  });

  const [showFullDetailsForm, setShowFullDetailsForm] = useState<boolean>(() => {
    if (draftData?.showFullDetailsForm !== undefined) return draftData.showFullDetailsForm;
    if (draftData?.formData?.nombreDestinatario) return true;
    return false;
  });

  // NUEVOS ESTADOS PARA ENTREVISTA DINÁMICA
  const [formPhase, setFormPhase] = useState<'spark' | 'details' | 'interview'>(() => {
    if (draftData?.formPhase) return draftData.formPhase;
    const params = new URLSearchParams(window.location.search);
    const urlFlow = params.get('flow') || params.get('c');
    const urlCategory = params.get('category');
    if (urlFlow === 'papa' || urlCategory === 'papa') {
      return 'details';
    }
    return 'spark';
  });
  const [initialContext, setInitialContext] = useState(draftData?.initialContext || '');
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>(draftData?.selectedOccasions || []);
  const [isGeneratingDetailsPrompt, setIsGeneratingDetailsPrompt] = useState(false);
  const [detailsPrompt, setDetailsPrompt] = useState({
    title: "Nombres, lugares y la historia",
    subtitle: "¿Cómo se llaman? ¿Dónde se conocieron? ¿Hay algo específico que debemos mencionar en la canción?",
    placeholder: "Ej: Él se llama Carlos y ella Ana, se conocieron en Madrid. Tienen 3 hijos...",
    familyTitle: "Familiares y personas importantes",
    familySubtitle: "¿Cómo se llaman las personas que giran a su alrededor? (Opcional pero recomendado)",
    familyPlaceholder: "Ej: Su pareja, sus hijos o sus mejores amigos..."
  });
  const [aiQuestions, setAiQuestions] = useState<string[]>(draftData?.aiQuestions || []);
  const [interviewAnswers, setInterviewAnswers] = useState<Record<string, string>>(draftData?.interviewAnswers || {});
  const [isGeneratingQuestions, setIsGeneratingQuestions] = useState(false);

  // Estados para Biografía Digital interactiva durante espera
  const [photoUrl, setPhotoUrl] = useState(draftData?.formData?.legacy_photo_url || '');
  const [isUploading, setIsUploading] = useState(false);
  const [customDedication, setCustomDedication] = useState(draftData?.formData?.custom_dedication || '');
  const [majorMilestone, setMajorMilestone] = useState(draftData?.formData?.major_milestone || '');
  const [isGeneratingBiography, setIsGeneratingBiography] = useState(false);
  const [biographyGenerated, setBiographyGenerated] = useState(false);
  const biographyGeneratedRef = useRef(biographyGenerated);
  useEffect(() => {
    biographyGeneratedRef.current = biographyGenerated;
  }, [biographyGenerated]);
  const isSubmittingMusicRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const urlCategory = params.get('category');
    const urlFlow = params.get('flow') || params.get('c');
    const data = draftData?.formData || {};
    return {
      category: (urlFlow === 'papa' || urlCategory === 'papa') ? 'papa' : (urlCategory || data.category || 'otro'),
      childName: data.childName || '',
      birthDate: data.birthDate || '',
      mensajeHablado: data.mensajeHablado || '',
      specificDetails: data.specificDetails || '',
      familyNames: data.familyNames || '',
      moodAndStyle: data.moodAndStyle || '',
      finalStylePrompt: data.finalStylePrompt || '',
      nombreDestinatario: data.nombreDestinatario || '',
      apellidoDestinatario: data.apellidoDestinatario || '',
      lugarOrigen: data.lugarOrigen || ''
    };
  });

  // AUTO-GUARDADO COMPLETO: Guarda todo el estado del borrador para no perder progreso
  useEffect(() => {
    const hasProgress = step > 1 || 
                        initialContext.trim() !== '' || 
                        formData.nombreDestinatario.trim() !== '' || 
                        formData.specificDetails.trim() !== '' ||
                        lyrics.trim() !== '';

    if (hasProgress) {
      const draft = {
        formData,
        step,
        lyrics,
        currentSongId,
        formPhase,
        initialContext,
        selectedOccasions,
        aiQuestions,
        interviewAnswers,
        landingFlow,
        showFullDetailsForm
      };
      localStorage.setItem('mn_draft_song', JSON.stringify(draft));
    } else {
      localStorage.removeItem('mn_draft_song');
    }
  }, [formData, step, lyrics, currentSongId, formPhase, initialContext, selectedOccasions, aiQuestions, interviewAnswers, landingFlow, showFullDetailsForm]);

  const handleClearDraft = () => {
    localStorage.removeItem('mn_draft_song');
    window.location.reload();
  };

  const ensureProfile = async (userId: string, userEmail?: string) => {
    // Intentar traer el perfil
    const { data: profile, error } = await supabase
      .from('mn_profiles')
      .select('tokens_balance')
      .eq('id', userId)
      .single();

    if (error && error.code === 'PGRST116') {
      // SI NO EXISTE EL PERFIL, CREARLO
      const { data: newProfile, error: createError } = await supabase
        .from('mn_profiles')
        .insert([{ 
           id: userId, 
           email: userEmail,
           tokens_balance: 3 // Regalo inicial
        }])
        .select()
        .single();
      
      if (!createError && newProfile) {
        setTokens(newProfile.tokens_balance);
      }
    } else if (!error && profile) {
      setTokens(profile.tokens_balance);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser) ensureProfile(currentUser.id, currentUser.email);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        ensureProfile(currentUser.id, currentUser.email);
        setShowLoginModal(false);
      } else {
        setTokens(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Respaldar letra en Supabase como borrador seguro ('lyrics_ready') apenas exista sesión
  const saveLyricsDraftToServer = async (activeUser: SupabaseUser, lyricsText: string) => {
    if (!lyricsText.trim()) return;
    try {
      const draftPayload = {
        user_id: activeUser.id,
        title: formData.category === 'hijo'
          ? (formData.childName || 'Borrador de Canción')
          : (formData.nombreDestinatario || formData.childName || 'Borrador de Canción'),
        lyrics: lyricsText,
        status: 'lyrics_ready',
        form_data: {
          ...formData,
          initialContext,
          interviewAnswers,
          aiQuestions,
          landing_flow: landingFlow
        }
      };

      if (currentSongId) {
        await supabase
          .from('mn_songs')
          .update({ lyrics: lyricsText, form_data: draftPayload.form_data })
          .eq('id', currentSongId)
          .eq('status', 'lyrics_ready');
      } else {
        const { data } = await supabase
          .from('mn_songs')
          .insert([draftPayload])
          .select('id')
          .single();
        if (data?.id) {
          setCurrentSongId(data.id);
        }
      }
    } catch (err) {
      console.warn('No se pudo respaldar el borrador de letra en servidor:', err);
    }
  };

  // Si entra con ?recuperar=1 y localStorage está vacío, intentar recuperar la última letra guardada en servidor
  useEffect(() => {
    if (!isRecoverMode || !user || lyrics.trim() !== '') return;
    let cancelled = false;
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    supabase
      .from('mn_songs')
      .select('id, lyrics, form_data')
      .eq('user_id', user.id)
      .eq('status', 'lyrics_ready')
      .gte('created_at', sevenDaysAgo)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data?.lyrics) return;
        setLyrics(data.lyrics);
        setCurrentSongId(data.id);
        if (data.form_data && typeof data.form_data === 'object') {
          setFormData((prev: any) => ({ ...prev, ...data.form_data }));
          if (data.form_data.initialContext) setInitialContext(data.form_data.initialContext);
          if (data.form_data.interviewAnswers) setInterviewAnswers(data.form_data.interviewAnswers);
          if (data.form_data.aiQuestions) setAiQuestions(data.form_data.aiQuestions);
        }
        setStep(2);
      });
    return () => { cancelled = true; };
  }, [isRecoverMode, user]);

  // Al iniciar sesión con una letra ya lista: respaldar en Supabase y arrancar generación automáticamente si venía de "¡COMPLETAR CANCIÓN!"
  useEffect(() => {
    if (!user || !lyrics.trim()) return;
    if (!currentSongId && !draftSyncedRef.current) {
      draftSyncedRef.current = true;
      saveLyricsDraftToServer(user, lyrics);
    }
    if (autoGenerateAfterAuth && tokens !== null && !showLoginModal && !isSubmittingMusicRef.current) {
      setAutoGenerateAfterAuth(false);
      handleConfirmLyrics();
    }
  }, [user, tokens, showLoginModal, autoGenerateAfterAuth, lyrics]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const buildPrompt = (data: any, answers: Record<string, string>, context: string, feedbackText?: string, previousLyrics?: string) => {
    let contextSummary = `Categoría: ${data.category}\n`;
    contextSummary += `Idea Inicial: ${context}\n`;
    
    if (data.category === 'hijo') {
      contextSummary += `DATOS DEL NIÑO/A (OBLIGATORIO INCLUIR): \n`;
      contextSummary += `- Nombre: ${data.childName}\n`;
      contextSummary += `- Fecha de Nacimiento: ${data.birthDate}\n`;
      contextSummary += `INSTRUCCIÓN PARA NIÑO: La canción debe mencionar su nombre, el significado de su nombre (o un mensaje sobre su origen) y la importancia del día que nació.\n\n`;
    }

    if (data.specificDetails) {
      contextSummary += `Detalles Específicos Adicionales: ${data.specificDetails}\n`;
    }
    if (data.familyNames) {
      contextSummary += `Personas importantes (esposa, hijos, etc.): ${data.familyNames}\n`;
    }
    contextSummary += `\nHechos y Detalles Extraídos de la Entrevista:\n`;
    Object.values(answers).forEach((a, index) => {
      contextSummary += `- Detalle ${index + 1}: ${a}\n`;
    });

    const isTribute = data.category === 'papa';
    const basePrompt = `Eres un compositor experto de canciones personalizadas. 
    Genera la letra completa de una canción siguiendo estos datos, estructurada con [Verse 1], [Chorus], [Verse 2], [Spoken Word], [Chorus], [Bridge], [Outro].
    
    CONTEXTO Y DETALLES EMOCIONALES:
    ${contextSummary}
    
    MENSAJE HABLADO (Para la sección [Spoken Word]):
    "${data.mensajeHablado}"
    
    ESTILO DE LA CANCIÓN DESEADO:
    ${data.moodAndStyle}
    
    INSTRUCCIONES CRÍTICAS DE REDACCIÓN:
    1. PROHIBICIÓN: No incluyas nunca la frase "Media Naranja" ni menciones a la plataforma en la letra. La canción debe ser 100% personal para el destinatario.
    2. NIÑOS/BEBÉS: Si la categoría es 'hijo', es MANDATORIO que investigues o deduzcas poéticamente el significado de su nombre "${data.childName}" y lo integres en un verso. Debe sentirse como una bendición o un regalo del destino.
    3. FLUIDEZ: Incorpora los detalles de las respuestas en la lírica de forma natural y poética.
    4. SPOKEN WORD: La sección [Spoken Word] debe contener el mensaje hablado proporcionado.${isTribute ? `\n    5. REGLAS DE FORMATO Y METATAGS (¡CRÍTICO PARA SUNO!): SUNO NO ENTIENDE INSTRUCCIONES DESCRIPTIVAS. NUNCA escribas frases narrativas dentro de los corchetes (por ejemplo, PROHIBIDO escribir: "[Baja la música, entra violín]"). Suno cantará ese texto por error. Si necesitas cambiar la música, usa ÚNICAMENTE metatags estructurales estándar de 1 o 2 palabras en inglés (ejemplo: [Break], [Guitar Solo], [Instrumental Interlude], [Drop], [Build], [Acapella]).
    6. PERSPECTIVA DEL NARRADOR: Canta desde la perspectiva de un observador ("él era...") o colectivo ("nuestro padre..."). Cuenta su historia en tercera persona, no le cantes directamente ("tú").` : `\n    5. METATAGS DE SUNO: NUNCA uses frases descriptivas en los corchetes (ej. "[Música suave]"). Suno lo cantará por error. Usa solo etiquetas cortas en inglés: [Verse], [Chorus], [Bridge], [Guitar Solo], [Break].`}
    ${isTribute ? '7' : '6'}. Responde ÚNICAMENTE con la letra estructurada.`;

    if (feedbackText && previousLyrics) {
      return `Eres un compositor experto. REESCRIBE la siguiente canción basándote exclusivamente en el AJUSTE solicitado.
      
LETRA ACTUAL:
${previousLyrics}

AJUSTE SOLICITADO:
"${feedbackText}"

INSTRUCCIONES:
1. Mantén la estructura [Verse 1], [Chorus], etc.
2. Incorpora el ajuste de forma natural.
3. Responde ÚNICAMENTE con la nueva letra.`;
    }
    return basePrompt;
  };

  const handleProceedToDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    const isContextEmpty = !initialContext.trim() && selectedOccasions.length === 0;
    if (isContextEmpty) return;
    
    if (formData.category === 'hijo') {
      if (!formData.childName?.trim() || !formData.birthDate?.trim()) {
        alert("Por favor, ingresa el nombre y la fecha de nacimiento.");
        return;
      }
    }
    
    const fullContext = selectedOccasions.length > 0 
      ? `[Ocasiones: ${selectedOccasions.join(', ')}]\n${initialContext}` 
      : initialContext;

    setIsGeneratingDetailsPrompt(true);
    try {
      const prompt = await generateDetailsPrompt(fullContext, formData.category);
      setDetailsPrompt({
        title: prompt.title || "Nombres, lugares y la historia",
        subtitle: prompt.subtitle || "¿Cómo se llaman? ¿Dónde se conocieron? ¿Hay algo específico que debemos mencionar?",
        placeholder: prompt.placeholder || "Ej: Él se llama Carlos y ella Ana, se conocieron en Madrid. Tienen 3 hijos...",
        familyTitle: prompt.familyTitle || "Familiares y personas importantes",
        familySubtitle: prompt.familySubtitle || "¿Cómo se llaman las personas que giran a su alrededor? (Opcional pero recomendado)",
        familyPlaceholder: prompt.familyPlaceholder || "Ej: Su pareja, sus hijos o sus mejores amigos..."
      });
    } catch (err) {
      console.error("Error al generar detalle base", err);
    } finally {
      setIsGeneratingDetailsPrompt(false);
      setFormPhase('details');
      window.scrollTo(0, 0);
    }
  };

  const handleStartInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (landingFlow === 'direct-papa') {
      if (!formData.nombreDestinatario.trim() || !formData.apellidoDestinatario.trim() || !formData.specificDetails.trim() || !formData.moodAndStyle.trim()) {
        alert("Por favor completa los campos obligatorios (*)");
        return;
      }
    } else {
      if (!formData.specificDetails.trim()) {
        alert("Cuéntanos al menos un detalle especial o anécdota para personalizar tus preguntas.");
        return;
      }
      if (!formData.moodAndStyle.trim()) {
        alert("Elige o escribe el estilo musical que te gustaría para la canción.");
        return;
      }
    }
    
    setIsGeneratingQuestions(true);
    try {
      let finalContext = initialContext;
      if (landingFlow === 'direct-papa') {
        finalContext = `Homenaje de vida e historia para mi papá ${formData.nombreDestinatario} ${formData.apellidoDestinatario}, nacido en ${formData.lugarOrigen || 'México'} el ${formData.birthDate || 'desconocido'}. Sus seres queridos y familia: ${formData.familyNames || 'desconocido'}. Detalles e hitos de su vida: ${formData.specificDetails}`;
        setInitialContext(finalContext);
      }

      const combinedContext = `Idea base: ${finalContext}. Detalles: ${formData.specificDetails}. Familia: ${formData.familyNames}. Estilo deseado: ${formData.moodAndStyle}`;
      const { questions, extractedName } = await generateInterviewQuestions(combinedContext, formData.category, formData.nombreDestinatario || formData.childName || undefined);
      setAiQuestions(questions);
      
      // Si la IA encontró el nombre, lo guardamos si no está ya especificado por el usuario.
      if (extractedName) {
        setFormData(prev => ({
          ...prev,
          nombreDestinatario: prev.nombreDestinatario || extractedName,
          childName: prev.category === 'hijo' && prev.childName ? prev.childName : (prev.childName || extractedName)
        }));
      }

      setFormPhase('interview');
      window.scrollTo(0, 0);
    } catch (error) {
      alert("Error al generar las preguntas. Por favor intenta de nuevo.");
    } finally {
      setIsGeneratingQuestions(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;
    setIsLoginLoading(true);
    setOtpError(null);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
        },
      });
      if (error) throw error;
      setOtpSent(true);
    } catch (err: any) {
      setOtpError(err?.message || 'No pudimos enviar el código. Intenta de nuevo.');
    } finally {
      setIsLoginLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = otpCode.replace(/\D/g, '').trim();
    if (!cleanEmail || cleanCode.length < 6) {
      setOtpError('Ingresa el código de verificación que enviamos a tu correo.');
      return;
    }
    setIsLoginLoading(true);
    setOtpError(null);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanCode,
        type: 'email',
      });
      if (error) throw error;
      trackFunnelEvent('sign_up', { method: 'email_otp' }, { dedupeKey: 'sign_up_otp' });
      setShowLoginModal(false);
      setOtpSent(false);
      setOtpCode('');
    } catch (err: any) {
      setOtpError('Código incorrecto o expirado. Revisa tu correo o solicita uno nuevo.');
    } finally {
      setIsLoginLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setIsLoginLoading(true);
    
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    
    if (signInError) {
      if (signInError.message.includes('Invalid login credentials')) {
        // Podría ser un usuario nuevo o alguien que se equivocó de contraseña
        const { error: signUpError } = await supabase.auth.signUp({ 
          email, 
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/crear-cancion?confirmed=true`
          }
        });
        if (signUpError) {
          if (signUpError.message.includes('already registered')) {
            alert("Contraseña incorrecta. Por favor intenta de nuevo.");
          } else {
            alert("Error: " + signUpError.message);
          }
        } else {
          alert("¡Cuenta casi lista! Por favor, revisa tu correo y confirma tu registro para poder continuar. No perderás tu progreso.");
        }
      } else {
        alert("Error de inicio de sesión: " + signInError.message);
      }
    }
    setIsLoginLoading(false);
  };

  const handleCheckout = () => {
    if (!currentSongId) {
      console.error("No currentSongId available for checkout!");
      alert("Hubo un problema al procesar el identificador de la canción. Por favor, ve a 'Mis Canciones' para realizar el pago de forma segura.");
      return;
    }
    recordPendingCheckout('solo_cancion', currentSongId, { songId: currentSongId });
    window.location.href = getStripeCheckoutUrl('solo_cancion', currentSongId);
  };

  const handleStartLyrics = async (e: React.FormEvent) => {
    e.preventDefault();

    setIsGenerating(true);
    try {
      const fullContext = selectedOccasions.length > 0 
        ? `[Ocasiones: ${selectedOccasions.join(', ')}]\n${initialContext}` 
        : initialContext;
      const prompt = buildPrompt(formData, interviewAnswers, fullContext);
      const generatedLyrics = await generateLyrics(prompt);
      setLyrics(generatedLyrics);
      trackFunnelEvent('questionnaire_completed', { category: formData.category }, { dedupeKey: 'questionnaire_completed' });
      trackFunnelEvent('lyrics_generated', { category: formData.category }, { dedupeKey: 'lyrics_generated' });
      
      // El borrador se mantiene en localStorage en el useEffect hasta confirmar la música
      if (user) {
        draftSyncedRef.current = true;
        saveLyricsDraftToServer(user, generatedLyrics);
      }
      setStep(2);
      window.scrollTo(0, 0);
    } catch (error: any) {
      console.error("Error generating lyrics:", error);
      const errMsg = error?.message || "";
      if (errMsg.includes("Bloqueo de Seguridad")) {
        alert("🔒 Filtro de Seguridad de Google AI:\n\nTu historia o algunas respuestas de la entrevista activaron los filtros de seguridad de la IA (por contener palabras sensibles relacionadas con armas, violencia o autolesión, incluso si son de juguete o anecdóticas).\n\nPor favor, cambia esas respuestas o detalles e inténtalo de nuevo.");
      } else if (errMsg.includes("GEMINI_ALERT [429]")) {
        alert("⏳ El servidor de IA está saturado en este momento debido a una alta cantidad de solicitudes.\n\nPor favor, espera unos segundos y vuelve a dar clic en 'COMPONER LETRA AHORA'.");
      } else {
        alert(`Hubo un problema al componer la letra:\n${errMsg.replace('Detalle técnico: ', '')}\n\nPor favor, verifica tus respuestas e inténtalo de nuevo.`);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRewrite = async () => {
    if (!feedback.trim()) return;
    setIsGenerating(true);
    try {
      const fullContext = selectedOccasions.length > 0 
        ? `[Ocasiones: ${selectedOccasions.join(', ')}]\n${initialContext}` 
        : initialContext;
      const prompt = buildPrompt(formData, interviewAnswers, fullContext, feedback, lyrics);
      const generatedLyrics = await generateLyrics(prompt);
      setLyrics(generatedLyrics);
      if (user) {
        saveLyricsDraftToServer(user, generatedLyrics);
      }
      trackFunnelEvent('lyrics_edited', { category: formData.category }, { dedupeKey: `lyrics_edited:${Date.now()}` });
      setFeedback('');
    } catch (error: any) {
      console.error("Error rewriting lyrics:", error);
      const errMsg = error?.message || "";
      if (errMsg.includes("Bloqueo de Seguridad")) {
        alert("🔒 Filtro de Seguridad de Google AI:\n\nEl ajuste solicitado activó los filtros de seguridad de la IA. Por favor, reformula tu petición evitando palabras sensibles e inténtalo de nuevo.");
      } else {
        alert(`Hubo un error al reescribir la letra:\n${errMsg.replace('Detalle técnico: ', '')}`);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const compressImage = (file: File): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 1200;
          const MAX_HEIGHT = 1200;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);

          canvas.toBlob((blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error("Canvas toBlob failed"));
            }
          }, 'image/jpeg', 0.8);
        };
        img.onerror = (err) => reject(err);
      };
      reader.onerror = (err) => reject(err);
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentSongId) {
      alert("Por favor, espera a que se inicie el proceso de creación antes de subir la foto.");
      return;
    }

    try {
      setIsUploading(true);
      
      const compressedBlob = await compressImage(file);
      const compressedFile = new File([compressedBlob], `image.jpg`, { type: 'image/jpeg' });

      const fileName = `${currentSongId}-legacy-${Date.now()}.jpg`;
      const path = `${user?.id || 'anonymous'}/${fileName}`;

      const { error } = await supabase.storage
        .from('memories')
        .upload(path, compressedFile);

      if (error) throw error;

      const { data: { publicUrl } } = supabase.storage
        .from('memories')
        .getPublicUrl(path);

      setPhotoUrl(publicUrl);
    } catch (error) {
      console.error('Error uploading image:', error);
      alert('Hubo un error al subir la imagen. Intenta con una imagen más pequeña.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleGenerateBiography = async () => {
    if (!currentSongId) return;
    setIsGeneratingBiography(true);
    try {
      const storyParts = [
        initialContext,
        formData.specificDetails,
        formData.familyNames ? `Familiares mencionados: ${formData.familyNames}` : null,
        formData.lugarOrigen ? `Origen: ${formData.lugarOrigen}` : null,
        formData.birthDate ? `Nacimiento: ${formData.birthDate}` : null
      ].filter(Boolean);
      const story = storyParts.join(". ");

      const combinedAnswers = [
        ...Object.values(interviewAnswers),
        customDedication ? `Dedicatoria especial: ${customDedication}` : null,
        majorMilestone ? `Mayor logro/hito: ${majorMilestone}` : null
      ].filter(Boolean) as string[];

      const infoData = await generateInfographicData(
        story,
        combinedAnswers,
        formData.nombreDestinatario || formData.childName || 'Homenajeado',
        formData.apellidoDestinatario || '',
        formData.category?.toUpperCase() || 'PAPA',
        'legacy'
      );

      // Traer datos de canción actual
      const { data: song } = await supabase
        .from('mn_songs')
        .select('form_data')
        .eq('id', currentSongId)
        .single();

      const currentFormData = song?.form_data || {};
      const updatedFormData = {
        ...currentFormData,
        ...formData,
        legacy_photo_url: photoUrl,
        custom_dedication: customDedication,
        major_milestone: majorMilestone,
        infographic_data: infoData,
        landing_flow: currentFormData.landing_flow || landingFlow
      };

      const { error } = await supabase
        .from('mn_songs')
        .update({ form_data: updatedFormData })
        .eq('id', currentSongId);

      if (error) throw error;
      
      setFormData(prev => ({
        ...prev,
        ...updatedFormData
      }));
      setBiographyGenerated(true);

      // Una vez generada la biografía digital, navegamos de inmediato al portal.
      // Si la canción sigue grabándose, la página destino manejará el polling en segundo plano.
      navigate(`/cancion/${currentSongId}`);
    } catch (err) {
      console.error("Error generating biography:", err);
      alert("Hubo un error al generar la Biografía Digital. Por favor, intenta de nuevo.");
    } finally {
      setIsGeneratingBiography(false);
    }
  };

  const handleConfirmLyrics = async () => {
    if (isSubmittingMusicRef.current) return;
    if (!user) {
      setAutoGenerateAfterAuth(true);
      setShowLoginModal(true);
      return;
    }

    if (tokens !== null && tokens <= 0 && user.email !== 'ritohp@gmail.com') {
      alert("❌ Ya utilizaste tu canción gratuita disponible.");
      return;
    }

    isSubmittingMusicRef.current = true;
    trackFunnelEvent('music_generation_started', { category: formData.category }, { dedupeKey: `music_gen_start:${Math.floor(Date.now() / 60000)}` });
    setStep(3);
    setGenerationStatus('generating');
    window.scrollTo(0, 0);

    try {
      const cleanedStyle = await cleanStylePrompt(formData.moodAndStyle, formData.category);
      setFormData(prev => ({...prev, finalStylePrompt: cleanedStyle}));

      const isTestMode = false;
      const { generateMusicTask, checkMusicStatus } = await import('../services/music');
      
      let taskId;
      if (isTestMode) {
        taskId = "mock-task-id-" + Date.now();
      } else {
        const uniqueTitle = 'Canción Personalizada ' + Math.floor(Date.now() / 1000);
        // Suno/Kie cachea basándose estrictamente en las letras (prompt) y estilo.
        // Añadimos un tag final único para forzar una NUEVA generación en sus servidores.
        const lyricsWithUniqueBypass = lyrics + `\n\n[Fade Out ${Math.floor(Date.now() / 1000)}]`;
        const idempotencyKey = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
          ? crypto.randomUUID()
          : `gen-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        // El servidor valida JWT, correo confirmado y reserva el crédito atómicamente (con reembolso automático si falla Kie.ai)
        taskId = await generateMusicTask(lyricsWithUniqueBypass, cleanedStyle, uniqueTitle, idempotencyKey);
      }

      let newSong;
      try {
        const songData = {
          user_id: user?.id,
          title: formData.category === 'hijo' ? (formData.childName || 'Canción Personalizada') : (formData.nombreDestinatario || formData.childName || 'Canción Personalizada'),
          lyrics: lyrics,
          status: 'generating_music',
          task_id: taskId,
          style_prompt: cleanedStyle,
          form_data: { 
            ...formData, 
            finalStylePrompt: cleanedStyle,
            initialContext,
            interviewAnswers,
            aiQuestions,
            landing_flow: landingFlow
          }
        };

        if (currentSongId) {
          const { data } = await supabase.from('mn_songs')
            .update(songData)
            .eq('id', currentSongId)
            .select()
            .single();
          newSong = data;
        } else {
          const { data } = await supabase.from('mn_songs')
            .insert([songData])
            .select()
            .single();
          newSong = data;
        }
        if (newSong) {
          setCurrentSongId(newSong.id);
          localStorage.removeItem('mn_draft_song');
        }
      } catch (err) {
        console.error("Error saving song:", err);
        setGenerationStatus('error');
        return;
      }
      
      if (newSong) {
        let attempts = 0;
        const maxAttempts = 100;
        const pollInterval = setInterval(async () => {
          attempts++;
          let response;
          if (isTestMode) {
            response = { response: { sunoData: [{ audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' }] } };
          } else {
            try {
              response = await checkMusicStatus(taskId);
            } catch (e) {
              console.error("Polling error detected:", e);
              clearInterval(pollInterval);
              setGenerationStatus('error');
              return;
            }
          }
          
          const sunoData = response?.data?.response?.sunoData || response?.response?.sunoData;
          
          if (sunoData && sunoData.length > 0) {
            const song1 = sunoData[0];
            const song2 = sunoData.length > 1 ? sunoData[1] : null;

            const isSong1Ready = song1?.audioUrl && song1.audioUrl.trim() !== '';
            const isSong2Ready = song2?.audioUrl && song2.audioUrl.trim() !== '';

            // Esperar a que ambas versiones estén listas para no perder la opción 2
            if (isSong1Ready && (isSong2Ready || attempts > 20)) {
              clearInterval(pollInterval);
              try {
                // Si el servidor (generate-music v18+) ya ingirió el master privado + preview de 90s,
                // NO volver a llamar process-audio ni sobrescribir audio_url en DB
                if (response?.processedByServer) {
                  setAudioUrl(song1.audioUrl);
                  setAudioUrl2(song2?.audioUrl || null);
                  setGenerationStatus('completed');
                  trackFunnelEvent('music_generation_completed', { category: formData.category }, { dedupeKey: `music_done:${newSong.id}` });
                  if (formData.category !== 'papa' || biographyGeneratedRef.current) {
                    navigate(`/cancion/${newSong.id}`);
                  }
                  fetchProfile(user!.id);
                  return;
                }

                let finalUrl1 = song1.audioUrl;
                let masterRef1: string | null = null;
                let finalUrl2 = null;
                let masterRef2: string | null = null;

                // Guardar master privado + muestra física de 90s en Supabase Storage
                try {
                  const { data: treatment1 } = await supabase.functions.invoke('process-audio', {
                    body: { originalUrl: song1.audioUrl, songId: newSong.id, version: 1 }
                  });
                  if (treatment1?.demoUrl || treatment1?.permanentAudioUrl) {
                    finalUrl1 = treatment1.demoUrl || treatment1.permanentAudioUrl;
                  }
                  if (treatment1?.masterRef) {
                    masterRef1 = treatment1.masterRef;
                  }
                } catch (tErr) {
                  console.warn("Could not save audio 1 to Supabase Storage:", tErr);
                }

                if (song2 && song2.audioUrl) {
                  try {
                    const { data: treatment2 } = await supabase.functions.invoke('process-audio', {
                      body: { originalUrl: song2.audioUrl, songId: newSong.id, version: 2 }
                    });
                    if (treatment2?.demoUrl || treatment2?.permanentAudioUrl) {
                      finalUrl2 = treatment2.demoUrl || treatment2.permanentAudioUrl;
                    } else {
                      finalUrl2 = song2.audioUrl;
                    }
                    if (treatment2?.masterRef) {
                      masterRef2 = treatment2.masterRef;
                    }
                  } catch (tErr) {
                    console.warn("Could not save audio 2 to Supabase Storage:", tErr);
                    finalUrl2 = song2.audioUrl;
                  }
                }

                setAudioUrl(finalUrl1);
                setAudioUrl2(finalUrl2);
                setGenerationStatus('completed');
                
                // Traer datos de canción actual en DB para no sobreescribir la biografía digital si ya se generó
                const { data: latestSong } = await supabase
                  .from('mn_songs')
                  .select('form_data')
                  .eq('id', newSong.id)
                  .single();

                const currentDbFormData = latestSong?.form_data || {};
                const updatedFormData = {
                  ...currentDbFormData,
                  ...formData,
                  finalStylePrompt: formData.finalStylePrompt || cleanedStyle,
                  version2: (song2 && (finalUrl2 || song2.audioUrl)) ? { 
                    audio_url: masterRef2 || finalUrl2 || song2.audioUrl, 
                    demo_url: finalUrl2 || song2.audioUrl,
                    song_id: song2.id 
                  } : null
                };

                await supabase.from('mn_songs').update({ 
                  audio_url: masterRef1 || finalUrl1,
                  demo_url: finalUrl1,
                  suno_id: song1.id,
                  form_data: updatedFormData,
                  status: 'completed'
                }).eq('id', newSong.id);

                if (formData.category !== 'papa' || biographyGeneratedRef.current) {
                  navigate(`/cancion/${newSong.id}`);
                }
              } catch (err) {
                console.error("Error post-procesando audios:", err);
                setAudioUrl(song1.audioUrl);
                setAudioUrl2(song2?.audioUrl || null);
                setGenerationStatus('completed');

                try {
                  const { data: latestSong } = await supabase
                    .from('mn_songs')
                    .select('form_data')
                    .eq('id', newSong.id)
                    .single();

                  const currentDbFormData = latestSong?.form_data || {};
                  const updatedFormData = {
                    ...currentDbFormData,
                    ...formData,
                    finalStylePrompt: formData.finalStylePrompt || cleanedStyle,
                    version2: song2 ? { 
                      audio_url: song2.audioUrl, 
                      demo_url: null,
                      song_id: song2.id 
                    } : null
                  };

                  await supabase.from('mn_songs').update({ 
                    audio_url: song1.audioUrl,
                    demo_url: null,
                    suno_id: song1.id,
                    form_data: updatedFormData,
                    status: 'completed'
                  }).eq('id', newSong.id);
                } catch (dbErr) {
                  console.error("Error al guardar estado de fallo en DB:", dbErr);
                }

                if (formData.category !== 'papa' || biographyGeneratedRef.current) {
                  navigate(`/cancion/${newSong.id}`);
                }
              }
              fetchProfile(user!.id);
            }
          }
          if (attempts >= maxAttempts) {
            clearInterval(pollInterval);
            setGenerationStatus('error');
          }
        }, isTestMode ? 1000 : 7000); 
      }
    } catch (error: any) {
      console.error("Critical Generation Error:", error);
      alert(`Error crítico al generar: ${error?.message || "Desconocido"}. Revisa tu conexión.`);
      setGenerationStatus('error');
    } finally {
      isSubmittingMusicRef.current = false;
    }
  };

  if (loading) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#FFFBF7] p-6 text-center animate-in fade-in duration-500">
      <div className="relative mb-6">
        <img 
          src="/mascota_loading.png" 
          alt="Naranjín" 
          className="w-48 h-48 md:w-56 md:h-56 object-contain animate-pulse mx-auto" 
        />
        <div className="absolute inset-0 border-4 border-dashed border-naranja-500/20 rounded-full animate-spin-slow pointer-events-none"></div>
      </div>
      <h2 className="text-2xl font-serif font-bold text-blush-800 mb-2">Conectando con Naranjín...</h2>
      <p className="text-ink-600/60 max-w-sm text-sm">
        Estamos preparando la mecha creativa para iniciar tu composición personalizada.
      </p>
      <style>{`
        @keyframes spinSlow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin-slow {
          animation: spinSlow 12s linear infinite;
        }
      `}</style>
    </div>
  );

  const getCategoryText = () => {
    switch (formData.category) {
      case 'pareja':
        return {
          title: "¿Cuál es la historia de amor?",
          desc: "Cuéntanos brevemente cómo se conocieron o qué hace especial su relación.",
          placeholder: "Ej: Nos conocimos en la universidad hace 3 años, fue amor a primera vista. Hemos superado la distancia juntos...",
          suggestions: ["🎄 Regalo de Navidad", "🥂 Aniversario", "💍 Pedir Matrimonio", "❤️ San Valentín", "💒 Boda", "🙏 Pedir Perdón", "🧸 Detalle Romántico"]
        };
      case 'mama':
        return {
          title: "¿Qué hace tan especial a mamá?",
          desc: "Escribe una breve reseña de mamá: qué te enseñó, su mayor virtud o qué significa para ti.",
          placeholder: "Ej: Mi mamá María es una guerrera. Sacó adelante a sus 3 hijos sola, hace las mejores enchiladas...",
          suggestions: ["🎄 Regalo de Navidad", "🎂 Cumpleaños", "👑 Día de las Madres", "🏆 Agradecimiento Especial", "🕊️ Homenaje"]
        };
      case 'papa':
        return {
          title: "¿Cuál es la chispa del homenaje?",
          desc: "Escribe una breve reseña de papá: a qué se dedica o dedicaba, qué le gusta hacer en su tiempo libre y qué representa para la familia.",
          placeholder: "Ej: Es un homenaje para mi papá José, fue maestro toda su vida, le apasiona la música...",
          suggestions: ["🎄 Regalo de Navidad", "🎂 Cumpleaños", "👨‍👦 Día del Padre", "🕊️ Homenaje Póstumo", "🏆 Su Jubilación"]
        };
      case 'hijo':
        return {
          title: "¿Qué mensaje quieres dejarle?",
          desc: "Escribe lo que sientes por él/ella, algún logro reciente o el mensaje que quieres dejarle para el futuro.",
          placeholder: "Ej: Para mi hijo Leo que cumple 5 años. Quiero que sepa que es mi mayor tesoro, que siga siendo tan alegre...",
          suggestions: ["🎄 Regalo de Navidad", "🍼 Recién Nacido / Bautizo", "🎂 Cumpleaños", "🎓 Graduación", "🏅 Un Logro Especial", "🧸 Canción de Cuna"]
        };
      case 'amigos':
        return {
          title: "¿De qué trata su amistad?",
          desc: "Cuéntanos sobre esa anécdota inolvidable, cómo se conocieron o por qué son inseparables.",
          placeholder: "Ej: Para mi mejor amiga Sofía. Nos conocemos desde el kinder, hemos pasado mil locuras juntas...",
          suggestions: ["🎄 Regalo de Navidad", "🎂 Cumpleaños", "🥂 Brindis / Despedida", "😂 Anécdota Divertida", "🤝 Agradecimiento"]
        };
      default:
        return {
          title: "¿Cuál es la chispa inicial?",
          desc: 'Ejemplo: "Es una canción para mi abuelo que cumple 80 años, fue agricultor y ama a su familia".',
          placeholder: "Escribe aquí de qué se trata la canción...",
          suggestions: ["🎄 Regalo de Navidad", "🎂 Cumpleaños", "🥳 Celebración", "🕊️ Homenaje", "🎁 Regalo Sorpresa"]
        };
    }
  };

  const categoryText = getCategoryText();

  return (
    <div className="relative min-h-[80vh] flex flex-col items-center py-16 px-4 md:px-6">
      
      {showLoginModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 animate-in fade-in duration-300">
          <div className="absolute inset-0 bg-ink-950/40 backdrop-blur-md" onClick={() => setShowLoginModal(false)}></div>
          <div className="max-w-md w-full bg-white p-10 rounded-[2.5rem] shadow-2xl text-center border border-blush-100 relative z-10 animate-in zoom-in-95 duration-300">
            <button onClick={() => setShowLoginModal(false)} className="absolute top-6 right-6 text-blush-400 hover:text-naranja-500 transition-colors">✕</button>
            <div className="w-16 h-16 bg-blush-50 text-blush-400 rounded-full flex items-center justify-center mx-auto mb-6"><Lock size={32} /></div>
            <h2 className="text-3xl font-serif text-blush-800 mb-2">¡Casi Listo!</h2>
            <p className="text-ink-600/70 mb-6 text-sm leading-relaxed">
              {usePasswordLogin
                ? 'Entra con tu correo y contraseña.'
                : otpSent
                  ? <>Te enviamos un código de verificación a <strong className="text-blush-800">{email}</strong>. <span className="block text-xs text-ink-600/60 mt-1">(Si usas Hotmail/Outlook, revisa también Correo no deseado / Spam)</span></>
                  : <>Ingresa tu correo y te enviaremos un <strong>código de verificación</strong> para guardar tu canción.</>}
              <br />
              <span className="text-naranja-500 font-bold italic">¡No perderás nada de lo que escribiste!</span>
            </p>

            {otpError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {otpError}
              </div>
            )}

            {!usePasswordLogin ? (
              !otpSent ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <input
                    type="email"
                    placeholder="tu@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-4 bg-blush-50 border border-blush-200 rounded-xl outline-none focus:ring-2 focus:ring-naranja-400 transition-all text-center font-medium"
                    required
                  />
                  <button
                    type="submit"
                    disabled={isLoginLoading}
                    className="w-full py-4 bg-naranja-500 text-white rounded-xl font-bold tracking-widest hover:bg-naranja-600 transition shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isLoginLoading ? <RefreshCw className="animate-spin" size={20} /> : "ENVIAR CÓDIGO AL CORREO"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={8}
                    placeholder="00000000"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    className="w-full px-4 py-4 bg-blush-50 border-2 border-naranja-300 rounded-xl outline-none focus:ring-2 focus:ring-naranja-400 transition-all text-center font-mono text-2xl font-black tracking-[0.25em] text-blush-900"
                    required
                  />
                  <button
                    type="submit"
                    disabled={isLoginLoading || otpCode.length < 6}
                    className="w-full py-4 bg-naranja-500 text-white rounded-xl font-bold tracking-widest hover:bg-naranja-600 transition shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isLoginLoading ? <RefreshCw className="animate-spin" size={20} /> : "VERIFICAR Y CONTINUAR"}
                  </button>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={() => { setOtpSent(false); setOtpCode(''); setOtpError(null); }}
                      className="text-blush-400 hover:text-naranja-500 font-semibold"
                    >
                      ← Cambiar correo
                    </button>
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={isLoginLoading}
                      className="text-naranja-600 hover:underline font-bold"
                    >
                      Reenviar código
                    </button>
                  </div>
                </form>
              )
            ) : (
              <form onSubmit={handleEmailLogin} className="space-y-4">
                <input 
                  type="email" 
                  placeholder="tu@email.com" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-4 bg-blush-50 border border-blush-200 rounded-xl outline-none focus:ring-2 focus:ring-naranja-400 transition-all text-center font-medium"
                  required
                />
                <input 
                  type="password" 
                  placeholder="Tu contraseña" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-4 bg-blush-50 border border-blush-200 rounded-xl outline-none focus:ring-2 focus:ring-naranja-400 transition-all text-center font-medium"
                  required
                />
                <button 
                  type="submit" 
                  disabled={isLoginLoading}
                  className="w-full py-4 bg-naranja-500 text-white rounded-xl font-bold tracking-widest hover:bg-naranja-600 transition shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isLoginLoading ? <RefreshCw className="animate-spin" size={20} /> : "ENTRAR"}
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={() => { setUsePasswordLogin(!usePasswordLogin); setOtpError(null); }}
              className="mt-5 text-[11px] text-blush-400 hover:text-naranja-500 font-semibold underline"
            >
              {usePasswordLogin ? 'Prefiero entrar con código al correo (sin contraseña)' : '¿Ya tienes contraseña? Entra con contraseña'}
            </button>
          </div>
        </div>
      )}

      <div className="max-w-5xl w-full bg-white md:bg-white/95 md:backdrop-blur-md p-4 sm:p-8 md:p-12 rounded-3xl md:rounded-[2.5rem] shadow-2xl border border-naranja-100/80 relative z-10">
        
        {/* BARRA DE PROGRESO VISUAL MOBILE-FIRST */}
        <div className="max-w-2xl mx-auto mb-6 sm:mb-8">
          <div className="flex items-center justify-between text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-2 px-1">
            <span className={step === 1 ? 'text-naranja-600' : 'text-emerald-600'}>
              {step > 1 ? '✓ 1. Tu Historia' : '1. Tu Historia'}
            </span>
            <span className={step === 2 ? 'text-naranja-600' : step > 2 ? 'text-emerald-600' : 'text-gray-300'}>
              {step > 2 ? '✓ 2. Letra' : '2. Letra'}
            </span>
            <span className={step === 3 ? 'text-naranja-600' : 'text-gray-300'}>
              3. Tu Canción
            </span>
          </div>
          <div className="w-full h-2 bg-blush-50 rounded-full overflow-hidden border border-blush-100">
            <div
              className="h-full bg-gradient-to-r from-naranja-400 via-naranja-500 to-rose-500 rounded-full transition-all duration-500"
              style={{
                width:
                  step === 1
                    ? formPhase === 'spark'
                      ? '18%'
                      : formPhase === 'details'
                        ? '35%'
                        : '52%'
                    : step === 2
                      ? '78%'
                      : '100%',
              }}
            />
          </div>
        </div>

        {step === 1 && (
          <div className="space-y-6 sm:space-y-8">
            {hasSavedProgress && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-gradient-to-r from-naranja-50 to-rose-50/70 border border-naranja-200/70 rounded-2xl p-4 max-w-2xl mx-auto text-xs sm:text-sm text-naranja-950 animate-in fade-in duration-500 shadow-sm">
                <div className="flex items-center gap-2.5 text-center sm:text-left">
                  <Sparkles className="text-naranja-500 shrink-0" size={18} />
                  <span>Continuando con tu borrador anterior.</span>
                </div>
                <button 
                  type="button" 
                  onClick={handleClearDraft} 
                  className="px-3.5 py-1.5 bg-white hover:bg-naranja-500 hover:text-white text-naranja-600 rounded-xl border border-naranja-200 text-[11px] font-bold uppercase tracking-wider transition-all duration-300 shadow-sm shrink-0"
                >
                  Empezar de nuevo
                </button>
              </div>
            )}
            
            <div className="text-center mb-4 sm:mb-8">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-gradient-to-r from-naranja-50 to-rose-50 border border-naranja-200/70 text-naranja-600 text-[10px] sm:text-xs font-black uppercase tracking-widest mb-3 shadow-xs">
                <Music size={13} />
                <span>Estudio Musical Personalizado</span>
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl mb-2 sm:mb-3 font-serif text-blush-900 leading-tight">
                {formData.category === 'papa' ? (
                  <>Crea su <span className="text-naranja-500 italic">Biografía Digital</span></>
                ) : (
                  <>Convierte tu historia en <span className="text-naranja-500 italic">Canción</span></>
                )}
              </h1>
              <p className="text-ink-600/70 text-sm sm:text-base font-light max-w-xl mx-auto">
                {formData.category === 'papa' ? (
                  "Cuéntanos un poco sobre él y deja que Naranjín organice su portal de recuerdos y su canción."
                ) : (
                  "En menos de 3 minutos tendrás una canción original con sus nombres y anécdotas reales."
                )}
              </p>
            </div>

            {formPhase === 'spark' ? (
              <form onSubmit={handleProceedToDetails} className="max-w-2xl mx-auto space-y-6 animate-in fade-in duration-500">
                <div className="bg-gradient-to-b from-white via-white to-naranja-50/30 p-5 sm:p-8 md:p-10 rounded-3xl border-2 border-naranja-100 shadow-xl space-y-6">
                  
                  {/* 1. TARJETAS VISUALES TÁCTILES: ¿PARA QUIÉN ES? */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg sm:text-2xl font-serif text-blush-900 flex items-center gap-2">
                        <span className="w-7 h-7 rounded-full bg-naranja-100 text-naranja-600 flex items-center justify-center text-xs font-black">1</span>
                        ¿Para quién es esta canción?
                      </h3>
                    </div>
                    
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                      {[
                        { id: 'pareja', label: 'Pareja', emoji: '💑', badge: '🎄 Top Navidad' },
                        { id: 'mama', label: 'Mamá', emoji: '💐' },
                        { id: 'papa', label: 'Papá', emoji: '👔' },
                        { id: 'hijo', label: 'Hijo / Niñ@', emoji: '🧸' },
                        { id: 'amigos', label: 'Amig@s / Familia', emoji: '🥂' },
                        { id: 'otro', label: 'Otro motivo', emoji: '🎵' },
                      ].map((cat) => {
                        const selected = formData.category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              setFormData({ ...formData, category: cat.id });
                              setSelectedOccasions([]);
                            }}
                            className={`relative flex flex-col items-center justify-center gap-1.5 p-3.5 sm:p-4 rounded-2xl border-2 text-center transition-all active:scale-95 ${
                              selected
                                ? 'bg-gradient-to-br from-naranja-500 to-rose-500 text-white border-transparent shadow-lg shadow-naranja-200/80 -translate-y-0.5'
                                : 'bg-white text-blush-900 border-blush-100 hover:border-naranja-300 hover:bg-naranja-50/40 shadow-xs'
                            }`}
                          >
                            {cat.badge && (
                              <span className={`absolute -top-2.5 right-2 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider shadow-sm ${
                                selected
                                  ? 'bg-amber-300 text-red-950'
                                  : 'bg-red-600 text-white'
                              }`}>
                                {cat.badge}
                              </span>
                            )}
                            <span className="text-2xl sm:text-3xl leading-none">{cat.emoji}</span>
                            <span className="text-xs sm:text-sm font-bold tracking-tight">{cat.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {formData.category === 'hijo' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5 bg-indigo-50 rounded-2xl border border-indigo-100 animate-in fade-in slide-in-from-top-2 duration-300">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-indigo-700 uppercase tracking-widest">Nombre del niño/a *</label>
                        <input 
                          type="text"
                          name="childName"
                          value={formData.childName}
                          onChange={handleChange}
                          placeholder="Ej: Mateo"
                          className="w-full p-3 rounded-xl border border-indigo-200 outline-none focus:ring-2 focus:ring-indigo-400 bg-white"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-indigo-700 uppercase tracking-widest">Fecha de nacimiento *</label>
                        <input 
                          type="date"
                          name="birthDate"
                          value={formData.birthDate}
                          onChange={handleChange}
                          className="w-full p-3 rounded-xl border border-indigo-200 outline-none focus:ring-2 focus:ring-indigo-400 bg-white"
                          required
                        />
                      </div>
                      <p className="md:col-span-2 text-[11px] text-indigo-600 italic mt-1">
                        Esta información es clave para que la canción incluya su nombre y el día que llegó a tu vida.
                      </p>
                    </div>
                  )}

                  {/* 2. LA CHISPA DE LA HISTORIA */}
                  <div className="space-y-3 pt-2 border-t border-blush-100/80">
                    <h3 className="text-lg sm:text-2xl font-serif text-blush-900 flex items-center gap-2">
                      <span className="w-7 h-7 rounded-full bg-naranja-100 text-naranja-600 flex items-center justify-center text-xs font-black">2</span>
                      {categoryText.title}
                    </h3>

                    {/* Sugerencias de Ocasión / Tags PRIMERO */}
                    <div className="pb-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2.5">
                        Elige la ocasión (toca una o varias):
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {categoryText.suggestions.map((suggestion, idx) => {
                          const isSelected = selectedOccasions.includes(suggestion);
                          const isChristmasTag = suggestion.includes('Navidad');
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                setSelectedOccasions(prev => 
                                  prev.includes(suggestion)
                                    ? prev.filter(item => item !== suggestion)
                                    : [...prev, suggestion]
                                );
                              }}
                              className={`px-3.5 py-2 border rounded-full text-xs font-semibold transition-all shadow-xs active:scale-95 ${
                                isSelected
                                  ? isChristmasTag
                                    ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white border-red-600 shadow-md shadow-red-200'
                                    : 'bg-naranja-500 text-white border-naranja-500 shadow-md shadow-naranja-200'
                                  : isChristmasTag
                                    ? 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100 font-bold'
                                    : 'bg-white border-blush-200 text-gray-700 hover:bg-naranja-50 hover:text-naranja-600 hover:border-naranja-300'
                              }`}
                            >
                              {isSelected ? '✓ ' : '+ '}{suggestion}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <NaranjinCoach tip="Entre más detalles reales me cuentes (sus nombres, cómo se conocieron o un recuerdo especial), ¡más piel chinita pondrá tu canción!" />
                    <p className="text-ink-600/70 text-xs sm:text-sm">
                      {categoryText.desc}
                    </p>
                    <textarea 
                      value={initialContext}
                      onChange={(e) => setInitialContext(e.target.value)}
                      placeholder={categoryText.placeholder}
                      className="w-full h-28 sm:h-36 bg-blush-50/40 border-2 border-blush-100 focus:border-naranja-400 rounded-2xl p-4 sm:p-5 outline-none focus:ring-4 focus:ring-naranja-100 text-sm sm:text-base font-medium resize-none transition-all placeholder:text-gray-400"
                      required
                    ></textarea>

                    {/* MEDIDOR DE MAGIA EN TIEMPO REAL */}
                    {(() => {
                      const len = initialContext.trim().length;
                      const pct = Math.min(100, Math.round((len / 140) * 100));
                      const statusText =
                        len === 0
                          ? '✨ Escribe 2 o 3 renglones con su historia para mejores resultados'
                          : len < 45
                            ? '🌱 Buen inicio... añade un detalle más (apodo, lugar o anécdota)'
                            : len < 115
                              ? '🔥 ¡Va tomando forma! Un detallito más y quedará de lujo'
                              : '💖 ¡Historia increíble! Con esto Naranjín hará pura magia';
                      const barColor =
                        len < 45
                          ? 'from-amber-400 to-naranja-400'
                          : len < 115
                            ? 'from-naranja-400 to-rose-500'
                            : 'from-emerald-400 to-emerald-500';
                      return (
                        <div className="space-y-1.5 px-1">
                          <div className="w-full h-1.5 bg-blush-50 rounded-full overflow-hidden">
                            <div
                              className={`h-full bg-gradient-to-r ${barColor} rounded-full transition-all duration-300`}
                              style={{ width: `${Math.max(len > 0 ? 12 : 0, pct)}%` }}
                            />
                          </div>
                          <p className="text-[11px] font-medium text-blush-700/80">
                            {statusText}
                          </p>
                        </div>
                      );
                    })()}
                  </div>

                  <button
                    type="submit"
                    disabled={isGeneratingDetailsPrompt || (!initialContext.trim() && selectedOccasions.length === 0)}
                    className="w-full py-4 sm:py-5 bg-gradient-to-r from-naranja-500 via-naranja-600 to-rose-500 text-white rounded-2xl font-black text-sm sm:text-base tracking-wider hover:brightness-110 transition-all shadow-xl shadow-naranja-200/70 disabled:opacity-50 flex items-center justify-center gap-2.5 active:scale-[0.98]"
                  >
                    {isGeneratingDetailsPrompt ? <RefreshCw className="animate-spin" size={18} /> : <Sparkles size={18} />}
                    <span>{isGeneratingDetailsPrompt ? "PREPARANDO TU HISTORIA..." : "CONTINUAR CON MI HISTORIA →"}</span>
                  </button>
                  <p className="text-[10px] text-gray-400 text-center">
                    🔒 Tus relatos son 100% confidenciales conforme a nuestro{' '}
                    <Link to="/privacidad" target="_blank" className="underline hover:text-naranja-600">
                      Aviso de Privacidad
                    </Link>.
                  </p>
                </div>
              </form>
            ) : formPhase === 'details' ? (
              <form onSubmit={handleStartInterview} className="max-w-2xl mx-auto space-y-8 animate-in slide-in-from-right-8 duration-700">
                {landingFlow === 'direct-papa' ? (
                  showFullDetailsForm && (
                    <button onClick={() => setShowFullDetailsForm(false)} type="button" className="flex items-center gap-2 text-blush-500 hover:text-naranja-500 transition-colors font-bold text-xs uppercase tracking-widest mb-2"><ArrowLeft size={16} /> Cambiar nombre</button>
                  )
                ) : (
                  <button onClick={() => setFormPhase('spark')} type="button" className="flex items-center gap-2 text-blush-500 hover:text-naranja-500 transition-colors font-bold text-xs uppercase tracking-widest mb-2"><ArrowLeft size={16} /> Volver a la chispa</button>
                )}
                
                <div className="bg-white p-6 md:p-10 rounded-3xl md:rounded-[3rem] border-2 border-naranja-100 shadow-xl space-y-8">
                  {landingFlow === 'direct-papa' && !showFullDetailsForm ? (
                    <div className="space-y-6 animate-in fade-in duration-500">
                      <div className="text-center py-4">
                        <span className="inline-block px-3 py-1 bg-naranja-50 text-naranja-600 rounded-full text-xs font-bold uppercase tracking-widest mb-4">Homenaje a Papá</span>
                        <h3 className="text-3xl font-serif text-blush-900 font-bold mb-2">¿Cómo se llama tu papá?</h3>
                        <p className="text-sm text-ink-600/60">Escribe su nombre completo para comenzar.</p>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-xs font-bold uppercase tracking-widest text-gray-500">Nombre(s) *</label>
                          <input 
                            type="text"
                            name="nombreDestinatario"
                            value={formData.nombreDestinatario || ''}
                            onChange={handleChange}
                            placeholder="Ej: José de la Luz"
                            className="w-full bg-blush-50/50 border border-blush-200 rounded-xl p-4 outline-none focus:ring-2 focus:ring-naranja-400 text-base transition-all font-medium text-center"
                            required
                          />
                        </div>

                        <div className="space-y-2">
                          <label className="text-xs font-bold uppercase tracking-widest text-gray-500">Apellido(s) *</label>
                          <input 
                            type="text"
                            name="apellidoDestinatario"
                            value={formData.apellidoDestinatario || ''}
                            onChange={handleChange}
                            placeholder="Ej: Sánchez Ramírez"
                            className="w-full bg-blush-50/50 border border-blush-200 rounded-xl p-4 outline-none focus:ring-2 focus:ring-naranja-400 text-base transition-all font-medium text-center"
                            required
                          />
                        </div>
                      </div>

                      <button 
                        type="button" 
                        onClick={() => {
                          if (formData.nombreDestinatario.trim() && formData.apellidoDestinatario.trim()) {
                            setShowFullDetailsForm(true);
                          } else {
                            alert("Por favor escribe el nombre y apellido de tu papá.");
                          }
                        }}
                        className="w-full py-4 bg-naranja-500 text-white rounded-xl font-bold text-base tracking-widest hover:bg-naranja-600 transition shadow-lg flex items-center justify-center gap-2"
                      >
                        CONTINUAR <Sparkles size={16} />
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-8 animate-in fade-in slide-in-from-top-4 duration-700">
                      {formData.category === 'papa' ? (
                        <>
                          {/* Campos Biográficos de Papá */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                              <h3 className="text-lg font-serif text-blush-800 flex items-center gap-3"><User className="text-naranja-500" /> Nombre(s) de Papá *</h3>
                              <p className="text-ink-600/70 text-xs italic mt-1">Primer y segundo nombre (sin apellidos).</p>
                              <input 
                                type="text"
                                name="nombreDestinatario"
                                value={formData.nombreDestinatario || ''}
                                onChange={handleChange}
                                placeholder="Ej: José de la Luz"
                                className="w-full mt-3 bg-blush-50/50 border border-blush-200 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-naranja-400 text-base transition-all font-medium"
                                required
                              />
                            </div>

                            <div>
                              <h3 className="text-lg font-serif text-blush-800 flex items-center gap-3"><User className="text-naranja-500" /> Apellido(s) de Papá *</h3>
                              <p className="text-ink-600/70 text-xs italic mt-1">Apellido paterno y materno.</p>
                              <input 
                                type="text"
                                name="apellidoDestinatario"
                                value={formData.apellidoDestinatario || ''}
                                onChange={handleChange}
                                placeholder="Ej: Sánchez Ramírez"
                                className="w-full mt-3 bg-blush-50/50 border border-blush-200 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-naranja-400 text-base transition-all font-medium"
                                required
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                              <h3 className="text-lg font-serif text-blush-800 flex items-center gap-3"><CalendarDays className="text-naranja-500" /> Fecha de Nacimiento</h3>
                              <p className="text-ink-600/70 text-xs italic mt-1">Para trazar el punto de partida en su línea de tiempo.</p>
                              <input 
                                type="text"
                                name="birthDate"
                                value={formData.birthDate || ''}
                                onChange={handleChange}
                                placeholder="Ej: 12 de Junio de 1950"
                                className="w-full mt-3 bg-blush-50/50 border border-blush-200 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-naranja-400 text-base transition-all font-medium"
                                required
                              />
                            </div>

                            <div>
                              <h3 className="text-lg font-serif text-blush-800 flex items-center gap-3"><Target className="text-naranja-500" /> Lugar de Origen</h3>
                              <p className="text-ink-600/70 text-xs italic mt-1">Establece el inicio geográfico de su biografía.</p>
                              <input 
                                type="text"
                                name="lugarOrigen"
                                value={formData.lugarOrigen || ''}
                                onChange={handleChange}
                                placeholder="Ej: Guadalajara, Jalisco"
                                className="w-full mt-3 bg-blush-50/50 border border-blush-200 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-naranja-400 text-base transition-all font-medium"
                                required
                              />
                            </div>
                          </div>

                          <div>
                            <h3 className="text-xl md:text-2xl font-serif text-blush-800 flex items-center gap-3"><Users className="text-naranja-500" /> ¿Quiénes son los pilares de su vida? (Familia)</h3>
                            <p className="text-ink-600/70 text-sm italic mt-2">Ingresa el nombre de su esposa, hijos y nietos (separados por comas). Estos nombres se grabarán en el árbol familiar interactivo de su Biografía Digital.</p>
                            <input 
                              type="text"
                              name="familyNames"
                              value={formData.familyNames || ''}
                              onChange={handleChange}
                              placeholder="Ej: Su esposa María, sus hijos Pedro, Laura y Lucía, y su nieto Mateo..."
                              className="w-full mt-4 bg-blush-50/50 border border-blush-200 rounded-2xl p-5 outline-none focus:ring-2 focus:ring-naranja-400 text-base transition-all font-medium"
                              required
                            />
                          </div>

                          <div>
                            <h3 className="text-xl md:text-2xl font-serif text-blush-800 flex items-center gap-3"><BookOpen className="text-naranja-500" /> Historia, Enseñanzas y Anécdotas</h3>
                            <p className="text-ink-600/70 text-sm italic mt-2">Cuéntanos hitos importantes de su vida, anécdotas divertidas y enseñanzas que te dejó.</p>
                            <div className="mt-4 bg-blush-50/50 border border-blush-200 rounded-2xl p-5">
                              <textarea 
                                name="specificDetails"
                                value={formData.specificDetails || ''}
                                onChange={handleChange}
                                placeholder="Ej: Empezó trabajando desde muy joven en el campo, luego se mudó a la ciudad y fundó su propio taller. Siempre nos enseñó que la familia es lo primero. Un día se cayó de una bicicleta persiguiendo un perro y toda la cuadra se rió con él..."
                                className="w-full h-40 bg-transparent border-none outline-none resize-none text-base font-medium"
                                required
                              ></textarea>
                            </div>
                          </div>
                        </>
                      ) : (
                        <>
                          {/* Formulario Estándar para Otras Categorías */}
                          <div>
                            <h3 className="text-xl md:text-2xl font-serif text-blush-800 flex items-center gap-3"><BookOpen className="text-naranja-500" /> {detailsPrompt.title}</h3>
                            <p className="text-ink-600/70 text-sm italic mt-2">{detailsPrompt.subtitle}</p>
                            <div className="mt-4 bg-blush-50/50 border border-blush-200 rounded-2xl p-5">
                              <textarea 
                                name="specificDetails"
                                value={formData.specificDetails || ''}
                                onChange={handleChange}
                                placeholder={detailsPrompt.placeholder}
                                className="w-full h-40 bg-transparent border-none outline-none resize-none text-base font-medium"
                                required
                              ></textarea>
                            </div>
                          </div>

                          <div>
                            <h3 className="text-xl md:text-2xl font-serif text-blush-800 flex items-center gap-3"><Users className="text-naranja-500" /> {detailsPrompt.familyTitle}</h3>
                            <p className="text-ink-600/70 text-sm italic mt-2">{detailsPrompt.familySubtitle}</p>
                            <input 
                              type="text"
                              name="familyNames"
                              value={formData.familyNames || ''}
                              onChange={handleChange}
                              placeholder={detailsPrompt.familyPlaceholder}
                              className="w-full mt-4 bg-blush-50/50 border border-blush-200 rounded-2xl p-5 outline-none focus:ring-2 focus:ring-naranja-400 text-base transition-all"
                            />
                          </div>
                        </>
                      )}
                      
                      <div>
                        <h3 className="text-xl md:text-2xl font-serif text-blush-800 flex items-center gap-3"><Music className="text-naranja-500" /> Género, tono y emoción de la canción</h3>
                        <p className="text-ink-600/70 text-sm italic mt-2">¿Cómo quieres que suene? (Con humor, poética, nostálgica, corrido bragado, mariachi tradicional, o banda sinaloense)</p>
                        <textarea 
                          name="moodAndStyle"
                          value={formData.moodAndStyle || ''}
                          onChange={handleChange}
                          placeholder={formData.category === 'papa' ? "Ej: Un corrido norteño con acordeón y bajo sexto, con tono alegre y mucho orgullo..." : "Ej: Quiero una cumbia rápida y alegre con un toque de humor, estilo Los Ángeles Azules..."}
                          className="w-full h-32 mt-4 bg-blush-50/50 border border-blush-200 rounded-2xl p-5 outline-none focus:ring-2 focus:ring-naranja-400 text-base resize-none transition-all font-medium"
                          required
                        ></textarea>
                      </div>

                      <button 
                        type="submit" 
                        disabled={
                          isGeneratingQuestions || 
                          !formData.specificDetails?.trim() || 
                          !formData.moodAndStyle?.trim() || 
                          (formData.category === 'papa' && (
                            !formData.nombreDestinatario?.trim() || 
                            !formData.apellidoDestinatario?.trim() || 
                            !formData.birthDate?.trim() || 
                            !formData.lugarOrigen?.trim() || 
                            !formData.familyNames?.trim()
                          ))
                        } 
                        className="w-full py-5 bg-naranja-500 text-white rounded-2.5xl font-bold text-lg tracking-widest hover:bg-naranja-600 transition shadow-lg disabled:opacity-50 flex items-center justify-center gap-3"
                      >
                        {isGeneratingQuestions ? <RefreshCw className="animate-spin" /> : <Sparkles />}
                        {isGeneratingQuestions ? "DISEÑANDO ENTREVISTA..." : "CONTINUAR"}
                      </button>
                    </div>
                  )}
                </div>
              </form>
            ) : (
              <form onSubmit={handleStartLyrics} className="space-y-10 animate-in slide-in-from-right-8 duration-700">
                <button onClick={() => setFormPhase('details')} type="button" className="flex items-center gap-2 text-blush-500 hover:text-naranja-500 transition-colors font-bold text-xs uppercase tracking-widest mb-4"><ArrowLeft size={16} /> Volver a detalles</button>
                
                <div className="text-center pb-4 space-y-2">
                  <h2 className="text-2xl sm:text-3xl font-serif text-blush-900">El Corazón de tu Historia</h2>
                  <p className="text-ink-600/70 text-sm max-w-xl mx-auto">
                    Responde al menos las <strong>3 preguntas esenciales</strong>. Las otras 3 son opcionales para darle aún más detalle y emoción a tu letra.
                  </p>
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-naranja-50 border border-naranja-200/70 text-naranja-700 text-xs font-bold">
                    <Sparkles size={13} />
                    <span>
                      {aiQuestions.filter((q) => (interviewAnswers[q] || '').trim().length > 0).length} de {aiQuestions.length} respondidas
                    </span>
                  </div>
                </div>

                <div className="max-w-2xl mx-auto">
                  <NaranjinCoach tip="No tiene que sonar poético, cuéntamelo como a un amigo. Si escribes 2 o 3 renglones por respuesta, ¡tu canción sonará como hecha por un compositor profesional!" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 md:gap-8">
                  {aiQuestions && aiQuestions.length > 0 && aiQuestions.map((q, i) => {
                    const isEssential = i < 3;
                    const isAnswered = (interviewAnswers[q] || '').trim().length > 0;
                    return (
                      <div
                        key={i}
                        className={`bg-white p-5 sm:p-6 md:p-7 rounded-3xl border-2 shadow-sm hover:shadow-md transition-all space-y-3.5 ${
                          isAnswered
                            ? 'border-emerald-200/90'
                            : isEssential
                              ? 'border-naranja-100'
                              : 'border-blush-100/80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5">
                            <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 mt-0.5 ${
                              isAnswered
                                ? 'bg-emerald-100 text-emerald-700'
                                : isEssential
                                  ? 'bg-naranja-100 text-naranja-600'
                                  : 'bg-blush-50 text-blush-500'
                            }`}>
                              {isAnswered ? '✓' : i + 1}
                            </span>
                            <label className="text-sm font-bold text-blush-900 leading-snug">{q}</label>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider shrink-0 ${
                            isEssential
                              ? 'bg-naranja-50 text-naranja-600 border border-naranja-200/70'
                              : 'bg-gray-100 text-gray-500'
                          }`}>
                            {isEssential ? 'Esencial *' : 'Opcional'}
                          </span>
                        </div>
                        <textarea 
                          value={interviewAnswers[q] || ''}
                          onChange={(e) => setInterviewAnswers({...interviewAnswers, [q]: e.target.value})}
                          className="w-full bg-blush-50/30 border border-blush-100 rounded-2xl p-3.5 sm:p-4 text-sm outline-none focus:ring-2 focus:ring-naranja-400 h-24 resize-none"
                          required={isEssential}
                          placeholder={isEssential ? "Escribe 2 o 3 renglones con tu respuesta..." : "Opcional: añade este detalle si quieres..."}
                        ></textarea>
                        {(() => {
                          const len = (interviewAnswers[q] || '').trim().length;
                          if (len === 0) {
                            return isEssential ? (
                              <p className="text-[10px] text-blush-400 px-1">
                                ✨ Tip: 2 o 3 renglones con detalles hacen que suene increíble
                              </p>
                            ) : null;
                          }
                          const pct = Math.min(100, Math.round((len / 110) * 100));
                          const label =
                            len < 35
                              ? '🌱 Añade un detallito más...'
                              : len < 90
                                ? '🔥 ¡Buena emoción! Un poco más y queda de lujo'
                                : '💖 ¡Emoción al máximo!';
                          const barColor =
                            len < 35
                              ? 'from-amber-400 to-naranja-400'
                              : len < 90
                                ? 'from-naranja-400 to-rose-500'
                                : 'from-emerald-400 to-emerald-500';
                          return (
                            <div className="space-y-1 px-1 animate-in fade-in duration-200">
                              <div className="w-full h-1 bg-blush-50 rounded-full overflow-hidden">
                                <div
                                  className={`h-full bg-gradient-to-r ${barColor} rounded-full transition-all duration-300`}
                                  style={{ width: `${Math.max(15, pct)}%` }}
                                />
                              </div>
                              <p className="text-[10px] font-semibold text-blush-700/80">{label}</p>
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })}

                  {/* CAMPO DE MENSAJE HABLADO */}
                  <div className="md:col-span-2 bg-gradient-to-br from-naranja-50 to-pink-50 p-6 md:p-10 rounded-3xl md:rounded-[3rem] border border-naranja-100 shadow-sm space-y-6">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-white rounded-full text-naranja-500 shadow-sm"><Mic size={24} /></div>
                      <div>
                        <h4 className="text-xl font-serif text-blush-800 leading-none">Mensaje Hablado Especial</h4>
                        <p className="text-ink-600/70 text-xs mt-1 italic">Este texto se incluirá como una narración emotiva en medio de la canción. Puedes escribirlo o grabarlo con tu voz.</p>
                      </div>
                    </div>
                    <div className="bg-white/80 border border-naranja-100 rounded-2xl p-6 shadow-inner">
                      <textarea 
                        name="mensajeHablado"
                        value={formData.mensajeHablado || ''}
                        onChange={handleChange}
                        placeholder="Escribe las palabras exactas que quieres que se escuchen (ej: 'Te amo con todo mi ser, nunca lo olvides...')"
                        className="w-full h-32 bg-transparent border-none outline-none resize-none text-base font-medium"
                      ></textarea>
                    </div>
                  </div>
                </div>

                <div className="pt-6 md:pt-10 text-center space-y-3">
                  <button type="submit" disabled={isGenerating} className="w-full flex items-center justify-center gap-3 px-6 md:px-8 py-5 md:py-6 bg-gradient-to-r from-naranja-500 to-naranja-600 text-white rounded-2xl md:rounded-2.5xl font-bold text-lg md:text-xl tracking-widest hover:brightness-110 transition-all shadow-xl disabled:opacity-50">
                    {isGenerating ? <RefreshCw className="animate-spin" /> : <Sparkles />}
                    <span>{isGenerating ? "ESCRIBIENDO LETRA..." : "COMPONER LETRA AHORA"}</span>
                  </button>
                  <p className="text-[11px] text-gray-400 text-center leading-relaxed max-w-lg mx-auto">
                    🔒 Al continuar, aceptas nuestros{' '}
                    <Link to="/terminos" target="_blank" className="underline hover:text-naranja-600 font-medium text-gray-600">
                      Términos de Servicio
                    </Link>{' '}
                    y autorizas el tratamiento de tus relatos conforme a nuestro{' '}
                    <Link to="/privacidad" target="_blank" className="underline hover:text-naranja-600 font-medium text-gray-600">
                      Aviso de Privacidad
                    </Link>. Tus anécdotas son 100% confidenciales.
                  </p>
                </div>
              </form>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="animate-in fade-in slide-in-from-bottom-8 duration-1000">
            <button onClick={() => setStep(1)} className="flex items-center gap-2 text-blush-500 hover:text-naranja-500 transition-colors font-bold text-xs uppercase tracking-widest mb-8"><ArrowLeft size={16} /> Volver a los datos</button>
            <div className="text-center mb-10">
              <h2 className="text-4xl font-serif text-blush-800 mb-2">Taller Poético</h2>
              <p className="text-ink-600/70">Revisa la letra de Gemini. Puedes editarla a mano o pedirle cambios.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
              <div className="lg:col-span-2">
                <div className="relative group">
                  <div className="absolute -inset-1 bg-gradient-to-r from-naranja-400 to-pink-400 rounded-3.5xl blur opacity-20 transition duration-1000"></div>
                  <textarea 
                    value={lyrics} 
                    onChange={(e) => setLyrics(e.target.value)} 
                    className="relative w-full h-[340px] sm:h-[460px] lg:h-[580px] bg-white border border-blush-100 rounded-3xl p-5 sm:p-8 md:p-10 font-serif text-base sm:text-lg leading-relaxed text-ink-700 shadow-sm focus:ring-1 focus:ring-naranja-200 outline-none resize-none"
                  ></textarea>
                </div>
              </div>

              <div className="space-y-6">
                <div className="bg-naranja-50/50 p-6 rounded-3xl border border-naranja-100">
                  <h4 className="font-bold text-naranja-700 mb-2 flex items-center gap-2 italic"><Sparkles size={16} /> ¿Algún ajuste?</h4>
                  <p className="text-xs text-naranja-600/70 mb-4">Dile a Naranjín qué mejorar (ej: "Más intensidad", "Añade nuestro aniversario").</p>
                  <textarea 
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Escribe aquí..."
                    className="w-full bg-white border border-naranja-100 rounded-xl p-4 text-sm outline-none focus:ring-2 focus:ring-naranja-400 h-28"
                  ></textarea>
                  <button onClick={handleRewrite} disabled={isGenerating || !feedback.trim()} className="w-full mt-4 py-3 bg-white border-2 border-naranja-500 text-naranja-600 rounded-xl font-bold text-xs hover:bg-naranja-500 hover:text-white transition-all flex items-center justify-center gap-2 disabled:opacity-50">
                    {isGenerating ? <RefreshCw size={14} className="animate-spin" /> : <RefreshCw size={14} />} REESCRIBIR CON NARANJÍN
                  </button>
                </div>

                <div className="bg-blush-50 p-6 rounded-3xl border border-blush-100 text-[10px] text-blush-500/80 uppercase font-bold tracking-widest space-y-3">
                  <p>• Estilo solicitado: {formData.moodAndStyle.substring(0, 50)}...</p>
                  <p>• Tokens: {tokens} disponibles</p>
                </div>

                <button onClick={handleConfirmLyrics} className="w-full py-5 bg-gradient-to-r from-naranja-500 to-naranja-600 text-white rounded-2.5xl font-bold text-lg tracking-widest hover:brightness-110 transition-all shadow-2xl flex items-center justify-center gap-3">
                  <CheckCircle2 size={24} /> ¡COMPLETAR CANCIÓN!
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="text-center py-16 animate-in zoom-in duration-700">
            {generationStatus === 'generating' || (generationStatus === 'completed' && !audioUrl) ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center max-w-5xl mx-auto">
                <div className={`lg:col-span-12 text-center space-y-6`}>
                  {generationStatus === 'completed' || audioUrl ? (
                    <div className="space-y-4">
                      <div className="relative inline-block">
                        <img 
                          src="/mascota_success.png" 
                          alt="Naranjín listo" 
                          className="w-40 h-40 md:w-48 md:h-48 object-contain mx-auto animate-bounce-slow" 
                        />
                      </div>
                      <h2 className="text-2xl md:text-3xl font-serif text-emerald-800">¡Tu Canción está Lista! 🎵</h2>
                      <p className="text-ink-600/70 text-sm max-w-xs mx-auto font-light leading-relaxed">
                        Naranjín ha terminado de componer y grabar tu canción personalizada.
                        <br /><br />
                        <strong>Redirigiendo a tu reproductor...</strong>
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="relative inline-block">
                        <img 
                          src="/mascota_loading.png" 
                          alt="Naranjín grabando" 
                          className="w-40 h-40 md:w-48 md:h-48 object-contain animate-pulse mx-auto" 
                        />
                        <div className="absolute inset-0 border-4 border-dashed border-naranja-500/20 rounded-full animate-spin-slow pointer-events-none"></div>
                      </div>
                      <h2 className="text-3xl font-serif text-blush-800">Estudio de Grabación</h2>
                      <p className="text-ink-600/70 text-sm max-w-xs mx-auto font-light">
                        Naranjín está afinando los instrumentos, arreglando los acordes y grabando las voces personalizadas. Tardará 1-2 minutos.
                      </p>
                      <div className="w-full max-w-xs mx-auto bg-blush-50 h-3 rounded-full overflow-hidden">
                        <div className="bg-gradient-to-r from-naranja-400 to-naranja-600 h-full animate-pulse" style={{ width: '70%' }}></div>
                      </div>
                      <p className="text-naranja-500 font-bold text-xs tracking-widest animate-pulse uppercase">Componiendo voces e instrumentos...</p>
                      
                      <div className="pt-4">
                        <button 
                          onClick={() => {
                            setStep(2);
                            setGenerationStatus('idle');
                          }}
                          className="text-blush-400 hover:text-naranja-500 font-bold text-xs uppercase tracking-[0.2em] transition-colors"
                        >
                          × Cancelar y volver
                        </button>
                      </div>
                    </>
                  )}
                </div>


              </div>
            ) : generationStatus === 'completed' && audioUrl ? (
              <div className="max-w-2xl mx-auto space-y-10 relative">
                {showDemoModal && (
                  <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 animate-in fade-in zoom-in duration-300">
                    <div className="absolute inset-0 bg-ink-950/40 backdrop-blur-md" onClick={() => setShowDemoModal(false)}></div>
                    <div className="bg-white rounded-[3rem] p-10 md:p-14 max-w-lg w-full shadow-2xl relative z-10 border border-naranja-100 text-center space-y-6">
                      <div className="w-20 h-20 bg-naranja-50 text-naranja-500 rounded-full flex items-center justify-center mx-auto mb-2">
                        <Lock size={40} />
                      </div>
                      <h3 className="text-3xl font-serif text-blush-800">¡La magia continúa! ✨</h3>
                      <p className="text-ink-600 leading-relaxed">
                        Has escuchado el adelanto de 1 minuto. La versión completa contiene toda la letra personalizada y la mejor calidad de sonido para tu regalo.
                      </p>
                      <button 
                        onClick={() => {
                          setShowDemoModal(false);
                          handleCheckout();
                        }}
                        className="w-full py-5 bg-gradient-to-r from-naranja-500 to-naranja-600 text-white rounded-2xl font-bold text-lg shadow-xl shadow-naranja-200 hover:scale-105 transition-all"
                      >
                        DESBLOQUEAR AHORA
                      </button>
                      <button 
                        onClick={() => setShowDemoModal(false)}
                        className="text-ink-400 text-xs font-bold uppercase tracking-widest hover:text-naranja-500 transition-all"
                      >
                        SEGUIR ESCUCHANDO EL DEMO
                      </button>
                    </div>
                  </div>
                )}
                <div className="relative inline-block mb-6">
                  <img 
                    src="/mascota_success.png" 
                    alt="Naranjín celebrando" 
                    className="w-40 h-40 object-contain mx-auto animate-bounce-slow" 
                  />
                  <style>{`
                    @keyframes bounceSlow {
                      0%, 100% { transform: translateY(0); }
                      50% { transform: translateY(-10px); }
                    }
                    .animate-bounce-slow {
                      animation: bounceSlow 3s ease-in-out infinite;
                    }
                  `}</style>
                </div>
                <div>
                  <h2 className="text-4xl font-serif text-blush-800 mb-2">¡Muestra Lista! 🎨</h2>
                  <p className="text-ink-600/70 text-lg">Escucha un adelanto de tu canción personalizada.</p>
                  <div className="mt-2 inline-block px-4 py-1 bg-amber-50 text-amber-600 text-[10px] font-bold uppercase tracking-widest rounded-full border border-amber-100 italic">
                    Versión Demo (1.5 Minutos con Marca de Agua)
                  </div>
                </div>
                <div className="bg-white p-8 md:p-12 rounded-[2.5rem] border-2 border-naranja-100 shadow-xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-5">
                    <Music size={120} />
                  </div>
                  
                  {/* Selector de Versiones */}
                  {audioUrl2 && (
                    <div className="flex bg-blush-50 p-1.5 rounded-2xl mb-8 relative z-10">
                      <button 
                        onClick={() => setSelectedVersion(1)}
                        className={`flex-1 py-3 rounded-xl font-bold text-xs transition-all ${selectedVersion === 1 ? 'bg-white text-naranja-600 shadow-sm' : 'text-blush-400'}`}
                      >
                        OPCIÓN 1
                      </button>
                      <button 
                        onClick={() => setSelectedVersion(2)}
                        className={`flex-1 py-3 rounded-xl font-bold text-xs transition-all ${selectedVersion === 2 ? 'bg-white text-naranja-600 shadow-sm' : 'text-blush-400'}`}
                      >
                        OPCIÓN 2
                      </button>
                    </div>
                  )}

                  <audio 
                    key={selectedVersion === 1 ? audioUrl : audioUrl2}
                    src={selectedVersion === 1 ? audioUrl! : audioUrl2!}
                    controls 
                    controlsList="nodownload" 
                    autoPlay
                    referrerPolicy="no-referrer"
                    onContextMenu={(e) => e.preventDefault()}
                    onTimeUpdate={(e) => {
                      if (e.currentTarget.currentTime >= 90) {
                        e.currentTarget.pause();
                        e.currentTarget.currentTime = 0;
                        setShowDemoModal(true);
                      }
                    }}
                    onError={(e) => {
                      console.error("Audio Load Error:", e);
                      // Intentar recargar una vez si falla
                      const audio = e.currentTarget;
                      if (!audio.getAttribute('data-retried')) {
                        audio.setAttribute('data-retried', 'true');
                        audio.load();
                      }
                    }}
                    className="w-full mb-4 custom-audio-player"
                  >
                    Tu navegador no soporta el reproductor de audio.
                  </audio>
                  
                  {/* Ayuda si falla la carga */}
                  <p className="text-[9px] text-blush-400 mb-8 italic">
                    ¿No escuchas nada? Intenta <button onClick={() => window.location.reload()} className="underline hover:text-naranja-500">recargar la página</button> o cambia de opción.
                  </p>
                  <div className="space-y-3 relative z-10">
                    {(formData.category === 'pareja' || formData.category === 'parejas') && currentSongId && (
                      <button
                        type="button"
                        onClick={() => navigate(`/personalizar-cuadro?songId=${currentSongId}`)}
                        className="w-full px-6 py-4 bg-gradient-to-r from-red-700 via-red-600 to-rose-600 text-white rounded-2xl font-black text-sm sm:text-base tracking-wider hover:brightness-110 transition-all shadow-xl shadow-red-200 flex items-center justify-center gap-2.5"
                      >
                        <span>🎬 ARMAR NUESTRO LOVEFLIX DE NAVIDAD ($399 MXN)</span>
                      </button>
                    )}
                    <button 
                      onClick={handleCheckout}
                      className="w-full px-8 py-4 sm:py-5 bg-gradient-to-r from-naranja-500 to-naranja-600 text-white rounded-2xl font-bold text-base sm:text-lg tracking-widest hover:scale-[1.02] transition-all shadow-xl shadow-naranja-200 flex items-center justify-center gap-3"
                    >
                      DESBLOQUEAR SOLO CANCIÓN ($249 MXN) <Sparkles size={20} />
                    </button>
                    <p className="text-[10px] text-ink-400 font-medium text-center">
                      Al comprar recibirás la versión original de alta fidelidad, de duración completa y sin voces de marca de agua.
                    </p>
                  </div>
                </div>


                <div className="pt-4">
                   <button onClick={() => setStep(1)} className="text-blush-400 text-xs font-bold hover:text-naranja-500 transition-all uppercase tracking-widest underline decoration-blush-200">
                    ¿PROBAR CON OTRA LETRA?
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-12">
                <div className="w-20 h-20 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
                  <RefreshCw size={40} />
                </div>
                <h2 className="text-2xl md:text-3xl font-serif text-blush-800 mb-4">Algo se complicó en el estudio</h2>
                <p className="text-ink-600/70 mb-8 max-w-md mx-auto">
                  Tuvimos un problema técnico o el tiempo de espera se agotó. 
                  <br/><br/>
                  <strong className="text-balance text-naranja-500 bg-naranja-50 p-2 rounded-lg inline-block text-sm">
                    ⚠️ Sin embargo, es muy probable que tu canción siga creándose en segundo plano. Incluso si hubo error aquí, por favor revisa el apartado "Mis Canciones" en un par de minutos. Podría ya estar terminada allí.
                  </strong>
                </p>
                <div className="flex flex-col gap-4 max-w-xs mx-auto">
                  <button onClick={() => setStep(2)} className="px-8 py-4 bg-blush-100 text-blush-800 rounded-2xl font-bold hover:bg-blush-200 transition">
                    VOLVER AL TALLER
                  </button>
                  <Link to="/mis-canciones" className="px-8 py-4 bg-naranja-500 text-white rounded-2xl font-bold hover:bg-naranja-600 transition shadow-lg inline-block">
                    VER MIS CANCIONES
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

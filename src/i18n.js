// Every word students see, in four languages: English, Dari, Pashto, Spanish.
// To fix a translation, change it here. Each line is: key: [English, Dari, Pashto, Spanish]
// {name}, {n}, {date} and similar are filled in by the site. Keep them as they are.
//
// The Dari and Pashto were written by Claude. Please have a native speaker check them.

export const LANGS = {
  en: { label: "English", html: "en", dir: "ltr", locale: "en-US", i: 0 },
  fa: { label: "دری", html: "fa-AF", dir: "rtl", locale: "fa-AF-u-ca-gregory-nu-latn", i: 1 },
  ps: { label: "پښتو", html: "ps", dir: "rtl", locale: "ps-AF-u-ca-gregory-nu-latn", i: 2 },
  es: { label: "Español", html: "es", dir: "ltr", locale: "es-US", i: 3 },
};

const STR = {
  // ---- Password and star code ----
  welcome: ["Welcome", "خوش آمدید", "ښه راغلاست", "Bienvenido"],
  type_password: ["Type the password your teacher gave you.", "رمزی را که معلم تان به شما داده است بنویسید.", "هغه پټنوم ولیکئ چې ښوونکي مو درکړی دی.", "Escribe la contraseña que te dio tu maestro."],
  password: ["Password", "رمز", "پټنوم", "Contraseña"],
  come_in: ["Come in", "داخل شوید", "ننوځئ", "Entrar"],
  bad_password: ["That password didn't work. Try again.", "این رمز درست نیست. دوباره کوشش کنید.", "دا پټنوم سم نه دی. بیا هڅه وکړئ.", "Esa contraseña no funcionó. Inténtalo otra vez."],
  your_star_code: ["Your star code", "کود ستارهٔ شما", "ستاسو د ستوري کوډ", "Tu código de estrella"],
  type_code: ["Type your star code. It looks like {example}. Your phone will remember it.", "کود ستارهٔ خود را بنویسید. مثل {example} است. تیلفون شما آن را به یاد می‌سپارد.", "د خپل ستوري کوډ ولیکئ. داسې ښکاري: {example}. ستاسو تلیفون به یې په یاد ولري.", "Escribe tu código de estrella. Se ve así: {example}. Tu teléfono lo va a recordar."],
  star_code: ["Star code", "کود ستاره", "د ستوري کوډ", "Código de estrella"],
  start: ["Start", "شروع", "پیل", "Empezar"],
  wrong_password_back: ["Wrong password? Go back", "رمز اشتباه است؟ برگردید", "پټنوم غلط دی؟ بېرته لاړ شئ", "¿Contraseña equivocada? Regresa"],
  code_not_found: ["We couldn't find that star code. Check it and try again.", "این کود ستاره پیدا نشد. آن را دوباره ببینید و کوشش کنید.", "دا د ستوري کوډ ونه موندل شو. وګورئ او بیا هڅه وکړئ.", "No encontramos ese código. Revísalo e inténtalo otra vez."],

  // ---- Home ----
  home: ["Home", "خانه", "کور", "Inicio"],
  salaam: ["Salaam, {name}!", "سلام، {name}!", "سلام، {name}!", "¡Salaam, {name}!"],
  stars_count: ["★ {n} stars", "★ {n} ستاره", "★ {n} ستوري", "★ {n} estrellas"],
  stars_count_one: ["★ 1 star", "★ 1 ستاره", "★ 1 ستوری", "★ 1 estrella"],
  announcement: ["Announcement", "اعلان", "اعلان", "Anuncio"],
  this_week: ["This week", "این هفته", "دا اونۍ", "Esta semana"],
  class_on: ["Class {date}", "صنف: {date}", "ټولګی: {date}", "Clase: {date}"],
  turn_in_by: ["Turn in by {date}", "تا {date} تسلیم کنید", "تر {date} پورې یې وسپارئ", "Entregar antes del {date}"],
  followups_done: ["{done} of {total} follow-ups done", "{done} از {total} تمرین تمام شد", "له {total} تمرینونو {done} بشپړ شول", "{done} de {total} tareas hechas"],
  followups_n: ["{n} follow-ups", "{n} تمرین", "{n} تمرینونه", "{n} tareas"],
  whats_new: ["What's new", "تازه‌ها", "نوي شیان", "Lo nuevo"],
  nothing_new: ["Nothing new yet. Check back soon.", "هنوز چیز تازه‌ای نیست. بعداً دوباره ببینید.", "تر اوسه نوی څه نشته. وروسته بیا وګورئ.", "Todavía no hay nada nuevo. Vuelve pronto."],
  find_work: ["Find your work", "کار خود را پیدا کنید", "خپل کار پیدا کړئ", "Busca tu trabajo"],
  dastarkhan_sub: ["Student work and questions", "کارهای شاگردان و سؤال‌ها", "د زده کوونکو کارونه او پوښتنې", "Trabajos y preguntas de estudiantes"],
  my_stars: ["My stars", "ستاره‌های من", "زما ستوري", "Mis estrellas"],
  not_you: ["Not you? Switch person", "شما نیستید؟ شخص را تغییر دهید", "تاسو نه یاست؟ کس بدل کړئ", "¿No eres tú? Cambia de persona"],

  // ---- Subjects and levels ----
  s_english: ["English", "انگلیسی", "انګلیسي", "Inglés"],
  s_math: ["Math", "ریاضی", "ریاضي", "Matemáticas"],
  s_social: ["Social Studies", "علوم اجتماعی", "ټولنیز علوم", "Estudios sociales"],
  s_science: ["Science", "ساینس", "ساینس", "Ciencias"],
  s_sol: ["SOL test prep", "آمادگی امتحان SOL", "د SOL ازموینې چمتووالی", "Preparación SOL"],
  s_workkeys: ["WorkKeys", "WorkKeys", "WorkKeys", "WorkKeys"],
  l_newcomer: ["Newcomer", "تازه‌وارد", "نوی راغلی", "Recién llegado"],
  l_beginner: ["Beginner", "مبتدی", "پیلونکی", "Principiante"],
  l_intermediate: ["Intermediate", "متوسط", "منځنی", "Intermedio"],
  l_advanced: ["Advanced", "پیشرفته", "پرمختللی", "Avanzado"],
  l_all: ["All levels", "همه سطح‌ها", "ټولې کچې", "Todos los niveles"],

  // ---- Subject pages ----
  weekly_lessons: ["Weekly lessons", "درس‌های هفته", "د اونۍ درسونه", "Lecciones de la semana"],
  all: ["All", "همه", "ټول", "Todos"],
  nothing_here: ["Nothing here yet. Check back soon.", "هنوز چیزی اینجا نیست. بعداً دوباره ببینید.", "تر اوسه دلته څه نشته. وروسته بیا وګورئ.", "Todavía no hay nada aquí. Vuelve pronto."],
  open: ["Open", "باز کنید", "خلاص کړئ", "Abrir"],
  sol_intro: ["Pick your SOL test. Each test has reviews, word games and story games. Start with the review, then play.", "امتحان SOL خود را انتخاب کنید. هر امتحان مرور، بازی لغت و بازی داستانی دارد. اول مرور کنید، بعد بازی کنید.", "خپله SOL ازموینه غوره کړئ. هره ازموینه بیاکتنه، د لغتونو لوبې او کیسه‌یي لوبې لري. لومړی بیاکتنه وکړئ، بیا لوبه وکړئ.", "Elige tu examen SOL. Cada examen tiene repasos, juegos de palabras y juegos de historias. Empieza con el repaso y luego juega."],
  series_count: ["{n} episodes", "{n} قسمت", "{n} برخې", "{n} episodios"],
  series_done: ["{n} done", "{n} تمام شد", "{n} بشپړ شول", "{n} hechos"],
  must_do: ["Must do", "لازمی", "اړین", "Obligatorio"],
  extra: ["Extra", "اضافی", "اضافي", "Extra"],

  // ---- Lesson page ----
  from_class: ["From class", "از صنف", "له ټولګي", "De la clase"],
  extra_heading: ["Extra · do more, earn more stars", "اضافی · بیشتر کار کنید، ستارهٔ بیشتر بگیرید", "اضافي · ډېر کار وکړئ، ډېر ستوري واخلئ", "Extra · haz más, gana más estrellas"],
  followups_soon: ["Follow-ups for this lesson are coming soon.", "تمرین‌های این درس به زودی می‌آید.", "د دې درس تمرینونه ژر راځي.", "Las tareas de esta lección llegan pronto."],
  what_i_turned_in: ["What I turned in", "چیزهایی که تسلیم کردم", "ما څه وسپارل", "Lo que entregué"],
  paper_work: ["Paper work", "کار کاغذی", "کاغذي کار", "Trabajo en papel"],
  activity: ["Activity", "فعالیت", "فعالیت", "Actividad"],
  photo_pdf: ["Photo/PDF", "عکس/PDF", "عکس/PDF", "Foto/PDF"],
  turned_in: ["Turned in", "تسلیم شد", "وسپارل شو", "Entregado"],
  waiting_teacher: ["Waiting for a teacher", "منتظر معلم", "د ښوونکي انتظار", "Esperando al maestro"],
  turn_in_paper: ["Turn in paper work", "کار کاغذی را تسلیم کنید", "کاغذي کار وسپارئ", "Entrega trabajo en papel"],
  turn_in_paper_help: ["Take a photo of your paper, or choose a PDF. A teacher will check it and give stars.", "از کاغذ خود عکس بگیرید، یا یک PDF انتخاب کنید. معلم آن را می‌بیند و ستاره می‌دهد.", "د خپل کاغذ عکس واخلئ، یا PDF غوره کړئ. ښوونکی به یې وګوري او ستوري به درکړي.", "Toma una foto de tu papel o elige un PDF. Un maestro lo revisará y te dará estrellas."],
  sent_ok: ["Sent! A teacher will check it soon.", "فرستاده شد! معلم به زودی آن را می‌بیند.", "ولېږل شو! ښوونکی به یې ژر وګوري.", "¡Enviado! Un maestro lo revisará pronto."],
  what_for: ["What is this for?", "این برای کدام کار است؟", "دا د کوم کار لپاره دی؟", "¿Para qué es esto?"],
  paper_for_lesson: ["Paper work for this lesson", "کار کاغذی این درس", "د دې درس کاغذي کار", "Trabajo en papel de esta lección"],
  photo_or_pdf: ["Photo or PDF", "عکس یا PDF", "عکس یا PDF", "Foto o PDF"],
  note_teacher: ["Note for your teacher (you can leave this empty)", "یادداشت برای معلم (می‌توانید خالی بگذارید)", "ښوونکي ته یادښت (کولی شئ تش یې پرېږدئ)", "Nota para tu maestro (puedes dejarlo vacío)"],
  send: ["Send", "بفرستید", "ولېږئ", "Enviar"],
  getting_ready: ["Getting your photo ready…", "عکس شما آماده می‌شود…", "ستاسو عکس چمتو کېږي…", "Preparando tu foto…"],
  sending: ["Sending…", "فرستاده می‌شود…", "لېږل کېږي…", "Enviando…"],
  too_big: ["That file is too big. Please choose one under 10 MB.", "این فایل خیلی بزرگ است. یک فایل کمتر از 10 MB انتخاب کنید.", "دا فایل ډېر لوی دی. له 10 MB څخه کوچنی فایل غوره کړئ.", "Ese archivo es muy grande. Elige uno de menos de 10 MB."],
  went_wrong: ["Something went wrong. Check your internet and try again.", "مشکلی پیش آمد. انترنت خود را ببینید و دوباره کوشش کنید.", "یوه ستونزه پېښه شوه. خپل انټرنېټ وګورئ او بیا هڅه وکړئ.", "Algo salió mal. Revisa tu internet e inténtalo otra vez."],
  choose_file: ["Please choose a photo or PDF.", "لطفاً یک عکس یا PDF انتخاب کنید.", "مهرباني وکړئ یو عکس یا PDF غوره کړئ.", "Por favor elige una foto o un PDF."],
  photo_pdf_only: ["Please send a photo or a PDF.", "لطفاً یک عکس یا PDF بفرستید.", "مهرباني وکړئ یو عکس یا PDF ولېږئ.", "Por favor envía una foto o un PDF."],
  try_again: ["Try again", "دوباره کوشش کنید", "بیا هڅه وکړئ", "Inténtalo otra vez"],
  back_lesson: ["Back to the lesson", "برگشت به درس", "بېرته درس ته", "Volver a la lección"],
  not_found: ["Not found", "پیدا نشد", "ونه موندل شو", "No encontrado"],
  not_here: ["This is not here anymore.", "این دیگر اینجا نیست.", "دا نور دلته نشته.", "Esto ya no está aquí."],
  go_home: ["Go home", "رفتن به خانه", "کور ته لاړ شئ", "Ir al inicio"],

  // ---- Turn in button (inside activities) ----
  k_back: ["Back", "برگشت", "بېرته", "Volver"],
  k_turnin: ["Turn in", "تسلیم", "سپارل", "Entregar"],
  k_done: ["Turned in ✓ · Send again", "تسلیم شد ✓ · دوباره بفرستید", "وسپارل شو ✓ · بیا یې ولېږئ", "Entregado ✓ · Enviar otra vez"],
  k_great: ["Great work! +{stars}", "آفرین! +{stars}", "شاباس! +{stars}", "¡Buen trabajo! +{stars}"],
  k_have: ["You have ★ {n} stars.", "شما ★ {n} ستاره دارید.", "تاسو ★ {n} ستوري لرئ.", "Tienes ★ {n} estrellas."],
  k_again: ["Sent again ✓", "دوباره فرستاده شد ✓", "بیا ولېږل شو ✓", "Enviado otra vez ✓"],
  k_saved_new: ["Your new answers are saved.", "جواب‌های تازهٔ شما ذخیره شد.", "ستاسو نوي ځوابونه خوندي شول.", "Tus nuevas respuestas están guardadas."],
  k_turned: ["Turned in ✓", "تسلیم شد ✓", "وسپارل شو ✓", "Entregado ✓"],
  k_saved: ["Your answers are saved.", "جواب‌های شما ذخیره شد.", "ستاسو ځوابونه خوندي شول.", "Tus respuestas están guardadas."],
  k_fail: ["Could not send. Check your internet and try again.", "فرستاده نشد. انترنت خود را ببینید و دوباره کوشش کنید.", "ونه لېږل شو. خپل انټرنېټ وګورئ او بیا هڅه وکړئ.", "No se pudo enviar. Revisa tu internet e inténtalo otra vez."],

  // ---- Stars page ----
  to_next: ["{n} more stars to the next badge", "{n} ستارهٔ دیگر تا نشان بعدی", "د راتلونکي نښان لپاره نور {n} ستوري", "{n} estrellas más para la próxima insignia"],
  all_badges: ["You have every badge!", "شما همهٔ نشان‌ها را دارید!", "تاسو ټول نښانونه لرئ!", "¡Tienes todas las insignias!"],
  badges: ["Badges", "نشان‌ها", "نښانونه", "Insignias"],
  class_board: ["Class board", "تختهٔ صنف", "د ټولګي تخته", "Tabla de la clase"],
  board_empty: ["No stars yet. Be the first!", "هنوز ستاره‌ای نیست. اولین نفر باشید!", "تر اوسه ستوري نشته. لومړی کس شئ!", "Todavía no hay estrellas. ¡Sé el primero!"],
  you: ["you", "شما", "تاسو", "tú"],
  how_earn: ["How to earn stars", "چطور ستاره بگیرید", "څنګه ستوري واخلئ", "Cómo ganar estrellas"],
  earn_main: ["Must-do follow-ups", "تمرین‌های لازمی", "اړین تمرینونه", "Tareas obligatorias"],
  earn_extra: ["Extras", "تمرین‌های اضافی", "اضافي تمرینونه", "Extras"],
  earn_paper: ["Paper work: a teacher gives stars after checking", "کار کاغذی: معلم بعد از دیدن ستاره می‌دهد", "کاغذي کار: ښوونکی له کتلو وروسته ستوري ورکوي", "Trabajo en papel: el maestro da estrellas después de revisarlo"],
  latest_stars: ["My latest stars", "ستاره‌های تازهٔ من", "زما وروستي ستوري", "Mis últimas estrellas"],
  n_stars_short: ["{n} stars", "{n} ستاره", "{n} ستوري", "{n} estrellas"],
  n_stars_one: ["1 star", "1 ستاره", "1 ستوری", "1 estrella"],
  b_first: ["First Star", "ستارهٔ اول", "لومړی ستوری", "Primera estrella"],
  b_rising: ["Rising Star", "ستارهٔ رو به بالا", "راختونکی ستوری", "Estrella en ascenso"],
  b_bright: ["Bright Star", "ستارهٔ روشن", "روښانه ستوری", "Estrella brillante"],
  b_shining: ["Shining Star", "ستارهٔ درخشان", "ځلانده ستوری", "Estrella resplandeciente"],
  b_super: ["Super Star", "ستارهٔ برتر", "غوره ستوری", "Súper estrella"],
  b_raft: ["Star of NoVA RAFT", "ستارهٔ NoVA RAFT", "د NoVA RAFT ستوری", "Estrella de NoVA RAFT"],
  b_extra: ["Extra Mile", "قدم اضافی", "اضافي ګام", "Milla extra"],
  b_extra_how: ["5 extras done", "5 تمرین اضافی", "5 اضافي تمرینونه", "5 extras hechos"],

  // ---- Dastarkhan ----
  c_general: ["General", "عمومی", "عمومي", "General"],
  c_show: ["Show your work", "کار خود را نشان دهید", "خپل کار وښایاست", "Muestra tu trabajo"],
  d_write: ["Write a message…", "یک پیام بنویسید…", "یو پیغام ولیکئ…", "Escribe un mensaje…"],
  d_post: ["Post", "بفرستید", "ولېږئ", "Publicar"],
  d_add_photo: ["Add a photo", "عکس اضافه کنید", "عکس زیات کړئ", "Agregar foto"],
  d_reply: ["Reply", "جواب", "ځواب", "Responder"],
  d_replies: ["{n} replies", "{n} جواب", "{n} ځوابونه", "{n} respuestas"],
  d_reply_one: ["1 reply", "1 جواب", "1 ځواب", "1 respuesta"],
  d_write_reply: ["Write a reply…", "یک جواب بنویسید…", "یو ځواب ولیکئ…", "Escribe una respuesta…"],
  d_new: ["New messages — tap to see", "پیام‌های تازه — برای دیدن بزنید", "نوي پیغامونه — د لیدو لپاره ټک وکړئ", "Mensajes nuevos — toca para ver"],
  d_empty: ["No messages yet. Say salaam!", "هنوز پیامی نیست. سلام بگویید!", "تر اوسه پیغام نشته. سلام ووایاست!", "Todavía no hay mensajes. ¡Di salaam!"],
  d_private: ["Private", "خصوصی", "خصوصي", "Privado"],
  d_private_help: ["Only the leaders can see these messages.", "فقط مسئولین این پیام‌ها را می‌بینند.", "یوازې مسؤلین دا پیغامونه ویني.", "Solo los líderes pueden ver estos mensajes."],
  d_rules: ["Be kind. Use first names only. Teachers can see everything here.", "مهربان باشید. فقط نام اول را بنویسید. معلمان همه چیز را اینجا می‌بینند.", "مهربان اوسئ. یوازې لومړی نوم ولیکئ. ښوونکي دلته هر څه ویني.", "Sé amable. Usa solo nombres. Los maestros pueden ver todo aquí."],
  d_too_fast: ["You are posting very fast. Wait a few minutes.", "شما خیلی تند پیام می‌فرستید. چند دقیقه صبر کنید.", "تاسو ډېر ژر پیغامونه لېږئ. څو دقیقې صبر وکړئ.", "Estás publicando muy rápido. Espera unos minutos."],
  d_empty_msg: ["Write something or add a photo.", "چیزی بنویسید یا عکس اضافه کنید.", "څه ولیکئ یا عکس زیات کړئ.", "Escribe algo o agrega una foto."],
  d_volunteer: ["Volunteer", "رضاکار", "رضاکار", "Voluntario"],
  d_leader: ["Leader", "مسئول", "مسؤل", "Líder"],
  d_channels: ["Channels", "کانال‌ها", "چینلونه", "Canales"],
};

export function tr(lang, key, vars) {
  const row = STR[key];
  if (!row) return key;
  const i = (LANGS[lang] || LANGS.en).i;
  let s = row[i] || row[0];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split("{" + k + "}").join(String(v));
  return s;
}

// The words the Turn in button needs, sent to the activity page.
export function kitWords(lang) {
  const out = {};
  for (const k of Object.keys(STR)) if (k.startsWith("k_") || k === "sending") out[k] = tr(lang, k);
  return out;
}

export function langFromRequest(request) {
  const m = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)nr_lang=([a-z]{2})/);
  return m && LANGS[m[1]] ? m[1] : "en";
}

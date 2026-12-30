import type { Locale, PrivacyCopy } from "../types";

/**
 * Keep this in step with what the code actually does. Sources of truth:
 * api/src/db/schema.ts (what the server stores), the books and known-words
 * IndexedDB stores (what stays in the browser), extension/wxt.config.ts
 * (permissions), backend/app/api/tutor.py (what the tutor receives) and
 * features/landing/model/waitlist.ts (the waitlist).
 */

const en: PrivacyCopy = {
  meta: {
    title: "Privacy · Ippo",
    description:
      "What Ippo, Ippo for Chrome and the waitlist collect, what stays on your device, and how to delete your data.",
  },
  title: "Privacy",
  updated: "Last updated: December 29, 2026",
  intro:
    "Ippo is an open-source project for reading Japanese. This page covers the web app, the Ippo for Chrome extension and the waitlist. The short version: we keep what you need to sign in, your cards and your reviews. Your books, your dictionaries and the words you mark as known stay on your device. No ads, no analytics, and we never sell data.",
  sections: [
    {
      title: "Your account",
      paragraphs: [
        "You sign in with Google. From your Google account we receive and store your name, email address, profile picture and Google account ID, plus the tokens Google issues so you stay signed in.",
        "Each sign-in creates a session. With it we store your IP address and your browser's user agent, and we set one cookie to keep you signed in. We use no tracking or advertising cookies.",
      ],
    },
    {
      title: "Cards and reviews",
      paragraphs: [
        "When you add a word to your SRS, from the reader or from Ippo for Chrome, we store the card on our server:",
      ],
      items: [
        "The word, its reading, its pitch accent and its meaning.",
        "The sentence you found it in, with its readings, and its translation when the subtitles had one.",
        "Any translation or notes you write on the card.",
        "The title and address of the source, such as a YouTube video, and your position in it when you added the word.",
        "Each review: the rating you gave and when, plus the schedule that decides when the card comes back.",
        "Your deck settings, such as new cards per day and whether to show a timer.",
      ],
    },
    {
      title: "The tutor",
      paragraphs: [
        "When you ask the tutor something, we send your question, the title of the book, the text and word you are asking about, the earlier messages of that conversation, your level and how many words you know to our server. Our server passes them to Anthropic's Claude API to write the answer. Your conversations are kept in your browser, not on our server. We count your questions to apply a daily limit. Anthropic processes these requests under its commercial terms.",
      ],
    },
    {
      title: "Translation",
      paragraphs: [
        "When you choose Translate, we send the text you selected and the language you want to our server, which passes it to Google Cloud Translation without your name, email or account. We count how many translations you make in a day, and don't store the text. The translation is kept in your browser, so opening it again sends nothing.",
        "THIS SERVICE MAY CONTAIN TRANSLATIONS POWERED BY GOOGLE. GOOGLE DISCLAIMS ALL WARRANTIES RELATED TO THE TRANSLATIONS, EXPRESS OR IMPLIED, INCLUDING ANY WARRANTIES OF ACCURACY, RELIABILITY, AND ANY IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.",
      ],
    },
    {
      title: "What stays on your device",
      paragraphs: ["These never leave your browser:"],
      items: [
        "EPUB books you import, their text except the parts you translate or ask the tutor about, and how far you've read in each one.",
        "The words you mark as known or learning in the reader.",
        "The dictionaries and the Japanese word splitter Ippo uses to look words up.",
      ],
    },
    {
      title: "Card audio",
      paragraphs: [
        "Your browser's own voice reads cards aloud. Some browsers offer voices that run on their maker's servers; with one of those, the word or sentence being read is sent there, not to us.",
      ],
    },
    {
      title: "Ippo for Chrome",
      paragraphs: [
        "The extension asks for two permissions: storage, to keep its dictionaries and settings on your device, and access to the active tab and to youtube.com, to show readings and meanings over subtitles. It reads subtitles on the page you're watching and processes them on your device.",
        "It contacts Ippo only when you're signed in: to show your account, to check whether a word you look up is already one of your cards, and to save a card when you add one. We don't keep a record of the words you look up.",
      ],
    },
    {
      title: "The waitlist",
      paragraphs: [
        "If you join the waitlist, we keep your email address, your language and the date you joined, only to send you one email when Ippo opens. While the waitlist is closed, the form stores nothing. To stop spam, we count sign-up attempts per IP address. We store only a keyed hash of the address, never the address itself, and delete it within a day. The form also runs Cloudflare Turnstile, which checks that a person is signing up: it sees your IP address and some signals from your browser, and it sets no tracking cookies.",
      ],
    },
    {
      title: "Who handles your data",
      paragraphs: ["We use these services to run Ippo, and each one gets only what it needs:"],
      items: [
        "Vercel hosts the web app and the API.",
        "Neon hosts the database where accounts, cards and reviews live.",
        "Google handles sign-in and translates the text you choose.",
        "Anthropic writes the tutor's answers.",
        "Cloudflare checks that waitlist sign-ups come from people.",
      ],
    },
    {
      title: "Deleting your data",
      paragraphs: [
        "To delete your account and everything stored with it, open the account menu, choose Account settings, then Delete account. It erases your account, sessions, cards and review history from our server right away, and signs Ippo for Chrome out. It can't be undone.",
        "If you can't sign in, email ipposupport2@gmail.com from the address on your account and we'll delete it for you.",
        "To clear what's on your device, remove your books in the reader, clear this site's data in your browser, or uninstall the extension. Saved translations stay until you clear this site's data, even after you remove the book.",
      ],
    },
    {
      title: "Changes",
      paragraphs: [
        "If what Ippo collects changes, we'll update this page and the date at the top before the change ships.",
      ],
    },
  ],
  back: "Back to Ippo",
};

const es: PrivacyCopy = {
  meta: {
    title: "Privacidad · Ippo",
    description:
      "Qué recogen Ippo, Ippo for Chrome y la lista de espera, qué se queda en tu dispositivo y cómo borrar tus datos.",
  },
  title: "Privacidad",
  updated: "Última actualización: 29 de diciembre de 2026",
  intro:
    "Ippo es un proyecto de código abierto para leer japonés. Esta página cubre la app web, la extensión Ippo for Chrome y la lista de espera. En resumen: guardamos lo necesario para que inicies sesión, tus tarjetas y tus repasos. Tus libros, tus diccionarios y las palabras que marcas como conocidas se quedan en tu dispositivo. Sin anuncios, sin analíticas, y nunca vendemos datos.",
  sections: [
    {
      title: "Tu cuenta",
      paragraphs: [
        "Inicias sesión con Google. De tu cuenta de Google recibimos y guardamos tu nombre, tu correo, tu foto de perfil y tu ID de cuenta de Google, además de los tokens que emite Google para mantener tu sesión abierta.",
        "Cada inicio de sesión crea una sesión. Con ella guardamos tu dirección IP y el user agent de tu navegador, y ponemos una cookie para mantenerte conectado. No usamos cookies de seguimiento ni de publicidad.",
      ],
    },
    {
      title: "Tarjetas y repasos",
      paragraphs: [
        "Cuando añades una palabra a tu SRS, desde el lector o desde Ippo for Chrome, guardamos la tarjeta en nuestro servidor:",
      ],
      items: [
        "La palabra, su lectura, su acento tonal y su significado.",
        "La oración en la que la encontraste, con sus lecturas, y su traducción cuando los subtítulos la tenían.",
        "La traducción o las notas que escribas en la tarjeta.",
        "El título y la dirección de la fuente, como un video de YouTube, y tu posición en ella cuando añadiste la palabra.",
        "Cada repaso: la calificación que diste y cuándo, además del calendario que decide cuándo vuelve la tarjeta.",
        "La configuración de tu mazo, como las tarjetas nuevas por día y si se muestra un temporizador.",
      ],
    },
    {
      title: "El tutor",
      paragraphs: [
        "Cuando le preguntas algo al tutor, enviamos a nuestro servidor tu pregunta, el título del libro, el texto y la palabra por los que preguntas, los mensajes anteriores de esa conversación, tu nivel y cuántas palabras conoces. Nuestro servidor se lo pasa a la API de Claude, de Anthropic, para escribir la respuesta. Tus conversaciones se guardan en tu navegador, no en nuestro servidor. Contamos tus preguntas para aplicar un límite diario. Anthropic procesa estas solicitudes según sus condiciones comerciales.",
      ],
    },
    {
      title: "Traducción",
      paragraphs: [
        "Cuando eliges Translate, enviamos el texto que seleccionaste y el idioma que quieres a nuestro servidor, que lo pasa a Google Cloud Translation sin tu nombre, tu correo ni tu cuenta. Contamos cuántas traducciones haces en un día y no guardamos el texto. La traducción se queda en tu navegador, así que volver a abrirla no envía nada.",
        "THIS SERVICE MAY CONTAIN TRANSLATIONS POWERED BY GOOGLE. GOOGLE DISCLAIMS ALL WARRANTIES RELATED TO THE TRANSLATIONS, EXPRESS OR IMPLIED, INCLUDING ANY WARRANTIES OF ACCURACY, RELIABILITY, AND ANY IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.",
      ],
    },
    {
      title: "Lo que se queda en tu dispositivo",
      paragraphs: ["Esto nunca sale de tu navegador:"],
      items: [
        "Los libros EPUB que importas, su texto salvo las partes que traduces o consultas con el tutor, y hasta dónde leíste cada uno.",
        "Las palabras que marcas como conocidas o en aprendizaje en el lector.",
        "Los diccionarios y el separador de palabras japonesas que usa Ippo para buscar palabras.",
      ],
    },
    {
      title: "Audio de las tarjetas",
      paragraphs: [
        "La voz de tu propio navegador lee las tarjetas. Algunos navegadores ofrecen voces que funcionan en los servidores de su fabricante; con una de esas, la palabra u oración que se lee se envía allí, no a nosotros.",
      ],
    },
    {
      title: "Ippo for Chrome",
      paragraphs: [
        "La extensión pide dos permisos: almacenamiento, para guardar sus diccionarios y su configuración en tu dispositivo, y acceso a la pestaña activa y a youtube.com, para mostrar lecturas y significados sobre los subtítulos. Lee los subtítulos de la página que estás viendo y los procesa en tu dispositivo.",
        "Solo se comunica con Ippo cuando tienes la sesión iniciada: para mostrar tu cuenta, para comprobar si una palabra que buscas ya es una de tus tarjetas y para guardar una tarjeta cuando la añades. No guardamos un registro de las palabras que buscas.",
      ],
    },
    {
      title: "La lista de espera",
      paragraphs: [
        "Si te unes a la lista de espera, guardamos tu correo, tu idioma y la fecha en que te uniste, solo para enviarte un correo cuando Ippo abra. Mientras la lista está cerrada, el formulario no guarda nada. Para frenar el spam, contamos los intentos de registro por dirección IP. Solo guardamos un hash con clave de la dirección, nunca la dirección en sí, y lo borramos en menos de un día. El formulario también usa Cloudflare Turnstile, que comprueba que quien se registra es una persona: ve tu dirección IP y algunas señales de tu navegador, y no pone cookies de seguimiento.",
      ],
    },
    {
      title: "Quién trata tus datos",
      paragraphs: ["Usamos estos servicios para que Ippo funcione, y cada uno recibe solo lo que necesita:"],
      items: [
        "Vercel aloja la app web y la API.",
        "Neon aloja la base de datos donde viven las cuentas, las tarjetas y los repasos.",
        "Google se encarga del inicio de sesión y traduce el texto que eliges.",
        "Anthropic escribe las respuestas del tutor.",
        "Cloudflare comprueba que los registros en la lista de espera vienen de personas.",
      ],
    },
    {
      title: "Borrar tus datos",
      paragraphs: [
        "Para borrar tu cuenta y todo lo que está guardado con ella, abre el menú de tu cuenta, elige Account settings y luego Delete account. Se borran al instante de nuestro servidor tu cuenta, tus sesiones, tus tarjetas y tu historial de repasos, y se cierra la sesión en Ippo for Chrome. No se puede deshacer.",
        "Si no puedes iniciar sesión, escribe a ipposupport2@gmail.com desde el correo de tu cuenta y la borraremos por ti.",
        "Para borrar lo que hay en tu dispositivo, quita tus libros en el lector, borra los datos de este sitio en tu navegador o desinstala la extensión. Las traducciones guardadas se quedan hasta que borres los datos de este sitio, aunque quites el libro.",
      ],
    },
    {
      title: "Cambios",
      paragraphs: [
        "Si cambia lo que recoge Ippo, actualizaremos esta página y la fecha de arriba antes de que el cambio llegue.",
      ],
    },
  ],
  back: "Volver a Ippo",
};

export const privacyCopy: Record<Locale, PrivacyCopy> = { en, es };

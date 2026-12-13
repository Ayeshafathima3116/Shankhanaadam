const TARGET_LANGS = ['en', 'te', 'hi', 'kn', 'ta', 'mr'];

const SEEDED_DEFAULT_ANNOUNCEMENT = {
  matchTitle: 'Participant Registration Open — Shankha Naadam 2027',
  translations: {
    en: {
      title: 'Participant Registration Open — Shankha Naadam 2027',
      message:
        'All conch-blowing devotees and participants aged 10+ years (beginners and experienced practitioners alike) from across India can submit participant details and download their registration confirmation slip for 05–06 January 2027 at Srisailam.',
    },
    te: {
      title: 'పాల్గొనేవారి నమోదు ప్రారంభమైంది — శంఖనాదం 2027',
      message:
        '10+ సంవత్సరాల వయస్సు గల భారతదేశం అంతటా ఉన్న అందరూ (కొత్తగా నేర్చుకునేవారు మరియు అనుభవజ్ఞులైన సాధకులు) 05–06 జనవరి 2027న శ్రీశైలంలో జరిగే ఉత్సవం కోసం తమ వివరాలను నమోదు చేసి ధృవీకరణ స్లిప్‌ను డౌన్‌లోడ్ చేసుకోవచ్చు.',
    },
    hi: {
      title: 'प्रतिभागी पंजीकरण प्रारंभ — शंखनादम् 2027',
      message:
        '10+ वर्ष आयु के भारत भर के सभी श्रद्धालु एवं शंख-वादक (शुरुआती और अनुभवी दोनों) 05–06 जनवरी 2027 को श्रीशैलम में आयोजित महोत्सव के लिए अपना विवरण दर्ज कर पंजीकरण पुष्टि पर्ची डाउनलोड कर सकते हैं।',
    },
    kn: {
      title: 'ಭಾಗವಹಿಸುವವರ ನೋಂದಣಿ ಪ್ರಾರಂಭ — ಶಂಖನಾದಮ್ 2027',
      message:
        '10+ ವರ್ಷ ವಯಸ್ಸಿನ ಭಾರತದಾದ್ಯಂತ ಇರುವ ಎಲ್ಲಾ ಆಸಕ್ತರು (ಆರಂಭಿಕರು ಹಾಗೂ ಅನುಭವಿ ಸಾಧಕರು) 05–06 ಜನವರಿ 2027ರಂದು ಶ್ರೀಶೈಲಂನಲ್ಲಿ ನಡೆಯುವ ಉತ್ಸವಕ್ಕೆ ತಮ್ಮ ವಿವರಗಳನ್ನು ಸಲ್ಲಿಸಿ ನೋಂದಣಿ ದೃಢೀಕರಣ ಚೀಟಿಯನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಬಹುದು.',
    },
    ta: {
      title: 'பங்கேற்பாளர் பதிவு தொடங்கியது — சங்கநாதம் 2027',
      message:
        '10+ வயதுடைய இந்தியா முழுவதும் உள்ள அனைவரும் (புதியவர்கள் மற்றும் அனுபவமிக்க கலைஞர்கள்) 05–06 ஜனவரி 2027 அன்று ஸ்ரீசைலத்தில் நடைபெறும் விழாவிற்குத் தங்கள் விவரங்களைச் சமர்ப்பித்து உறுதிச் சீட்டைப் பதிவிறக்கலாம்.',
    },
    mr: {
      title: 'सहभागी नोंदणी सुरू — शंखनादम् २०२७',
      message:
        '१०+ वयोगटातील देशभरातील सर्व भाविक व शंखवादक (नवशिक्यांपासून अनुभवी साधकांपर्यंत) ०५–०६ जानेवारी २०२७ रोजी श्रीशैलम येथे होणाऱ्या महोत्सवासाठी आपली माहिती नोंदवून पुष्टीकरण पत्र डाउनलोड करू शकतात.',
    },
  },
};

async function translateSnippet(text, targetLang) {
  const clean = String(text || '').trim();
  if (!clean) return '';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2200);
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
      targetLang
    )}&dt=t&q=${encodeURIComponent(clean)}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return '';
    const data = await res.json();
    if (!Array.isArray(data?.[0])) return '';
    const translated = data[0]
      .map((part) => (Array.isArray(part) ? part[0] || '' : ''))
      .join('')
      .trim();
    return translated;
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ensures all 5 supported languages (`en`, `te`, `hi`, `kn`, `ta`) have
 * persistent translations stored for an announcement while respecting any
 * manually provided translation fields.
 */
export async function buildAnnouncementTranslations(
  title,
  message,
  providedTranslations = {},
  { forceRefreshMissing = true } = {}
) {
  const cleanTitle = String(title || '').trim();
  const cleanMsg = String(message || '').trim();

  if (cleanTitle === SEEDED_DEFAULT_ANNOUNCEMENT.matchTitle) {
    return structuredClone(SEEDED_DEFAULT_ANNOUNCEMENT.translations);
  }

  const result = {};
  const tasks = [];

  for (const lang of TARGET_LANGS) {
    const manual = providedTranslations?.[lang] || {};
    const existingTitle = String(manual.title || '').trim();
    const existingMsg = String(manual.message || '').trim();

    result[lang] = {
      title: existingTitle,
      message: existingMsg,
    };

    if (!forceRefreshMissing) continue;

    if (!existingTitle && cleanTitle) {
      tasks.push(
        translateSnippet(cleanTitle, lang).then((t) => {
          if (t) result[lang].title = t.slice(0, 220);
        })
      );
    }
    if (!existingMsg && cleanMsg) {
      tasks.push(
        translateSnippet(cleanMsg, lang).then((m) => {
          if (m) result[lang].message = m.slice(0, 2400);
        })
      );
    }
  }

  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }

  // Ensure every language has at least a non-empty fallback when offline
  for (const lang of TARGET_LANGS) {
    if (!result[lang].title) result[lang].title = cleanTitle;
    if (!result[lang].message) result[lang].message = cleanMsg;
  }

  return result;
}

export function hasAllDistinctOrFilledTranslations(doc) {
  const tr = doc?.translations;
  if (!tr) return false;
  return TARGET_LANGS.every(
    (lang) =>
      Boolean(tr[lang]?.title && tr[lang].title.trim()) &&
      Boolean(tr[lang]?.message && tr[lang].message.trim())
  );
}

import fs from 'node:fs';
import path from 'node:path';
import { SERVER_ROOT } from '../config/env.js';

export const SUPPORTED_PDF_LANGUAGES = ['en', 'te', 'hi', 'kn', 'ta', 'mr'];

const WINDOWS_NIRMALA_FONT = 'C:\\Windows\\Fonts\\Nirmala.ttc';
const FONTS_DIR = path.join(SERVER_ROOT, 'assets', 'fonts');

export function normalizePdfLang(rawLang) {
  const code = String(rawLang || 'en').trim().toLowerCase().split('-')[0];
  return SUPPORTED_PDF_LANGUAGES.includes(code) ? code : 'en';
}

function registerBundledFont(doc, alias, fileName) {
  const fullPath = path.join(FONTS_DIR, fileName);
  if (!fs.existsSync(fullPath)) return null;
  try {
    doc.registerFont(alias, fullPath);
    return alias;
  } catch {
    return null;
  }
}

let fontkitAnchorPatched = false;

function patchFontkitNullAnchor(doc, fontAlias) {
  if (fontkitAnchorPatched || !fontAlias) return;
  try {
    doc.font(fontAlias);
    const gpos = doc._font?.font?._layoutEngine?.engine?.GPOSProcessor;
    if (gpos) {
      const proto = Object.getPrototypeOf(gpos);
      if (proto && typeof proto.getAnchor === 'function' && !proto.__snNullAnchorPatched) {
        const origGetAnchor = proto.getAnchor;
        proto.getAnchor = function safeGetAnchor(anchor, ...rest) {
          if (!anchor) return { x: 0, y: 0 };
          return origGetAnchor.call(this, anchor, ...rest);
        };
        proto.__snNullAnchorPatched = true;
      }
      fontkitAnchorPatched = true;
    }
  } catch {
    // Ignore if font engine is not initialized
  }
}

export function registerPdfFonts(doc) {
  const bundledRegular = registerBundledFont(doc, 'NotoRegular', 'NotoSans-Regular.ttf');
  const bundledBold = registerBundledFont(doc, 'NotoBold', 'NotoSans-Bold.ttf');
  const tamil = registerBundledFont(doc, 'NotoTamilBold', 'NotoSansTamil-Bold.ttf');
  const devanagari = registerBundledFont(doc, 'NotoDevanagariBold', 'NotoSansDevanagari-Bold.ttf');
  const telugu = registerBundledFont(doc, 'NotoTeluguBold', 'NotoSansTelugu-Bold.ttf');
  const kannada = registerBundledFont(doc, 'NotoKannadaBold', 'NotoSansKannada-Bold.ttf');
  const malayalam = registerBundledFont(doc, 'NotoMalayalamBold', 'NotoSansMalayalam-Bold.ttf');

  patchFontkitNullAnchor(doc, telugu || tamil || bundledBold);

  if (bundledRegular && bundledBold) {
    return {
      regular: bundledRegular,
      bold: bundledBold,
      italic: bundledRegular,
      tamil: tamil || bundledBold,
      devanagari: devanagari || bundledBold,
      telugu: telugu || bundledBold,
      kannada: kannada || bundledBold,
      malayalam: malayalam || bundledBold,
      hasIndicFont: Boolean(tamil || devanagari || telugu || kannada || malayalam),
    };
  }

  if (fs.existsSync(WINDOWS_NIRMALA_FONT)) {
    try {
      doc.registerFont('IndicRegular', WINDOWS_NIRMALA_FONT, 'NirmalaUI');
      doc.registerFont('IndicBold', WINDOWS_NIRMALA_FONT, 'NirmalaUI-Bold');
      return {
        regular: 'IndicRegular',
        bold: 'IndicBold',
        italic: 'IndicRegular',
        tamil: 'IndicBold',
        devanagari: 'IndicBold',
        telugu: 'IndicBold',
        kannada: 'IndicBold',
        malayalam: 'IndicBold',
        hasIndicFont: true,
      };
    } catch {
      // Fallback safely below
    }
  }
  return {
    regular: 'Helvetica',
    bold: 'Helvetica-Bold',
    italic: 'Helvetica-Oblique',
    tamil: 'Helvetica-Bold',
    devanagari: 'Helvetica-Bold',
    telugu: 'Helvetica-Bold',
    kannada: 'Helvetica-Bold',
    malayalam: 'Helvetica-Bold',
    hasIndicFont: false,
  };
}

export function pickPdfFont(text, fonts, preferBold = true) {
  const s = String(text || '');
  if (/[\u0B80-\u0BFF]/.test(s) && fonts.tamil) return fonts.tamil;
  if (/[\u0C00-\u0C7F]/.test(s) && fonts.telugu) return fonts.telugu;
  if (/[\u0900-\u097F]/.test(s) && fonts.devanagari) return fonts.devanagari;
  if (/[\u0C80-\u0CFF]/.test(s) && fonts.kannada) return fonts.kannada;
  if (/[\u0D00-\u0D7F]/.test(s) && fonts.malayalam) return fonts.malayalam;
  return preferBold ? fonts.bold : fonts.regular;
}

export const PDF_TRANSLATIONS = {
  en: {
    locale: 'en-IN',
    eventTitle: 'SHANKHANAADHAM',
    eventSubtitle: 'National Conch Blowing Festival 2027',
    eventDates: '05–06 January 2027',
    eventVenue: 'Srisailam, Andhra Pradesh, India',
    coordinatedLine: 'Coordinated with INTACH Nandyal Chapter, Srisaila Devasthanam & Andhra Pradesh AYUSH Department',
    common: {
      yes: 'Yes',
      no: 'No',
      male: 'Male',
      female: 'Female',
      other: 'Other',
      years: 'Years',
      notRequired: 'Not Required',
      accommodationRequested: 'Requested (Subject to Availability)',
      confirmed: 'Confirmed',
      pendingReview: 'Pending Review',
      cancelled: 'Cancelled',
    },
    experienceLevels: {
      'Experienced Traditional Practitioner': 'Experienced Traditional Practitioner',
      'Temple / Vaidika Ceremonial Performer': 'Temple / Vaidika Ceremonial Performer',
      'Cultural / Ensemble Artist': 'Cultural / Ensemble Artist',
      'Devotional Enthusiast (Regular Practice)': 'Devotional Enthusiast (Regular Practice)',
    },
    reg: {
      docTitle: 'Registration Confirmation',
      docSubject: 'Official Participant Registration Confirmation',
      uniqueIdLabel: 'UNIQUE PARTICIPANT ID',
      statusPrefix: 'Status:',
      ribbonTitle: 'OFFICIAL REGISTRATION CONFIRMATION SLIP',
      photoUnavailable: 'Photograph Unavailable',
      photoLabel: 'PARTICIPANT PHOTOGRAPH',
      fields: {
        surname: 'Surname',
        fullName: 'Full Name',
        dobAge: 'Date of Birth / Age',
        gender: 'Gender',
        mobile: 'Mobile Number',
        email: 'Email Address',
        aadhaar: 'Aadhaar (Masked)',
        location: 'Location',
        address: 'Address',
        experience: 'Conch Experience',
        emergency: 'Emergency Contact',
        accommodation: 'Accommodation',
        physicallyFit: 'Physically Fit',
        ownRisk: 'Own-Risk Declaration',
        registeredOn: 'Registered On',
      },
      boxHeading: 'REGISTRATION CONFIRMED — REPORTING & PARTICIPANT INSTRUCTIONS',
      welcomeBody:
        'Sri / Smt. {{name}} is respectfully welcomed to Shankhanaadham – National Conch Blowing Festival 2027 (05–06 January 2027) at Srisailam, Andhra Pradesh. Please retain your Unique Participant ID ({{id}}) for all reporting desk communications.',
      instruction1:
        '• Please carry this printed or digital confirmation slip along with an original government-issued photo ID and your personal Shankha (conch).',
      instruction2:
        '• Notice: This document is a Registration Confirmation Slip only and does not constitute a Participation Certificate. Participation certificates are issued separately after physical attendance verification at the venue.',
      footerBanner: '॥ శుభం భూయాత్ ॥  Shankhanaadham – National Conch Blowing Festival 2027 | Srisailam',
      generatedFor: 'Generated electronically for Participant ID {{id}} on {{date}}',
    },
    cert: {
      docTitle: 'Participation Certificate',
      docSubject: 'Official Participation Certificate',
      heldAtPrefix: 'Held at',
      certNoLabel: 'CERTIFICATE NO.',
      idPrefix: 'ID:',
      ribbonTitle: 'CERTIFICATE OF PARTICIPATION',
      photoUnavailable: 'Photo Unavailable',
      certifyIntro: 'This is to respectfully certify that',
      representing: 'Representing {{district}}, {{state}}',
      citationBody:
        'actively participated in the traditional conch-blowing gathering of {{event}}, held at {{venue}}, with verified physical attendance on {{dates}}.',
      recognitionLine:
        'In recognition of their contribution to preserving India’s sacred Shankhanaadham heritage.',
      scanToVerify: 'SCAN QR TO VERIFY',
      codePrefix: 'Code:',
      signatory1: 'Convener, INTACH Nandyal Chapter',
      signatory2: 'Cultural Wing Representative, Srisaila Devasthanam',
      footerVerify: 'Issued on {{date}}  •  Verify online at /verify-certificate/{{code}}',
    },
  },
  te: {
    locale: 'te-IN',
    eventTitle: 'శంఖనాదం (SHANKHANAADHAM)',
    eventSubtitle: 'జాతీయ శంఖ మహోత్సవం 2027',
    eventDates: '05–06 జనవరి 2027',
    eventVenue: 'శ్రీశైలం, ఆంధ్రప్రదేశ్, భారతదేశం',
    coordinatedLine: 'ఇంటాక్ నంద్యాల చాప్టర్, శ్రీశైల దేవస్థానం మరియు ఆంధ్రప్రదేశ్ ఆయుష్ విభాగం సమన్వయంతో',
    common: {
      yes: 'అవును',
      no: 'కాదు',
      male: 'పురుషుడు',
      female: 'స్త్రీ',
      other: 'ఇతరులు',
      years: 'సంవత్సరాలు',
      notRequired: 'అవసరం లేదు',
      accommodationRequested: 'వసతి అభ్యర్థించబడింది (లభ్యతకు లోబడి)',
      confirmed: 'నిర్ధారించబడింది',
      pendingReview: 'సమీక్షలో ఉంది',
      cancelled: 'రద్దు చేయబడింది',
    },
    experienceLevels: {
      'Experienced Traditional Practitioner': 'అనుభవజ్ఞులైన సాంప్రదాయ శంఖవాదకులు',
      'Temple / Vaidika Ceremonial Performer': 'ఆలయ / వైదిక క్రతువుల ప్రదర్శకులు',
      'Cultural / Ensemble Artist': 'సాంస్కృతిక / బృంద కళాకారులు',
      'Devotional Enthusiast (Regular Practice)': 'భక్తి సాధకులు (నిత్య సాధన)',
    },
    reg: {
      docTitle: 'నమోదు నిర్ధారణ పత్రం',
      docSubject: 'అధికారిక పాల్గొనేవారి నమోదు నిర్ధారణ',
      uniqueIdLabel: 'ప్రత్యేక పాల్గొనేవారి ఐడి',
      statusPrefix: 'స్థితి:',
      ribbonTitle: 'అధికారిక నమోదు నిర్ధారణ పత్రం',
      photoUnavailable: 'ఫోటో అందుబాటులో లేదు',
      photoLabel: 'పాల్గొనేవారి ఫోటో',
      fields: {
        surname: 'ఇంటి పేరు',
        fullName: 'పూర్తి పేరు',
        dobAge: 'పుట్టిన తేదీ / వయస్సు',
        gender: 'లింగం',
        mobile: 'మొబైల్ నంబర్',
        email: 'ఇమెయిల్ చిరునామా',
        aadhaar: 'ఆధార్ (పాక్షికంగా దాచబడింది)',
        location: 'ప్రాంతం',
        address: 'చిరునామా',
        experience: 'శంఖ పూరణ అనుభవం',
        emergency: 'అత్యవసర సంప్రదింపు',
        accommodation: 'వసతి',
        physicallyFit: 'శారీరక దృఢత్వం',
        ownRisk: 'స్వయంప్రకటన',
        registeredOn: 'నమోదు తేదీ',
      },
      boxHeading: 'నమోదు నిర్ధారించబడింది — రిపోర్టింగ్ మరియు సూచనలు',
      welcomeBody:
        'శ్రీ / శ్రీమతి {{name}} గారిని శ్రీశైలం, ఆంధ్రప్రదేశ్‌లో జరిగే శంఖనాదం – జాతీయ శంఖ మహోత్సవం 2027 (05–06 జనవరి 2027) కు సాదరంగా ఆహ్వానిస్తున్నాము. దయచేసి అన్ని రిపోర్టింగ్ డెస్క్ సంప్రదింపులకు మీ ప్రత్యేక ఐడి ({{id}}) ను భద్రపరుచుకోండి.',
      instruction1:
        '• దయచేసి ఈ ప్రింటెడ్ లేదా డిజిటల్ నిర్ధారణ పత్రంతో పాటు అసలు ప్రభుత్వ ఫోటో గుర్తింపు కార్డు మరియు మీ వ్యక్తిగత శంఖమును తీసుకురండి.',
      instruction2:
        '• గమనిక: ఇది కేవలం నమోదు నిర్ధారణ పత్రం మాత్రమే; ఇది పాల్గొన్న ధృవీకరణ పత్రం కాదు. వేదిక వద్ద ప్రత్యక్ష హాజరు ధృవీకరణ తర్వాత సర్టిఫికేట్లు విడిగా జారీ చేయబడతాయి.',
      footerBanner: '॥ శుభం భూయాత్ ॥  శంఖనాదం – జాతీయ శంఖ మహోత్సవం 2027 | శ్రీశైలం',
      generatedFor: 'పాల్గొనేవారి ఐడి {{id}} కోసం {{date}} న ఎలక్ట్రానిక్‌గా రూపొందించబడింది',
    },
    cert: {
      docTitle: 'పాల్గొన్న ధృవీకరణ పత్రం',
      docSubject: 'అధికారిక పాల్గొన్న ధృవీకరణ పత్రం',
      heldAtPrefix: 'వేదిక:',
      certNoLabel: 'ధృవీకరణ పత్రం నం.',
      idPrefix: 'ఐడి:',
      ribbonTitle: 'పాల్గొన్న ధృవీకరణ పత్రం',
      photoUnavailable: 'ఫోటో లేదు',
      certifyIntro: 'ఇందుమూలంగా సాదరంగా ధృవీకరించునది ఏమనగా',
      representing: '{{district}}, {{state}} నుండి ప్రాతినిధ్యం వహిస్తూ',
      citationBody:
        '{{venue}} లో జరిగిన {{event}} సాంప్రదాయ శంఖనాద సమ్మేళనంలో {{dates}} తేదీ(ల)లో ప్రత్యక్ష హాజరు ధృవీకరణతో ఉత్సాహంగా పాల్గొన్నారు.',
      recognitionLine:
        'భారతదేశ పవిత్ర శంఖనాద వారసత్వ పరిరక్షణకు వారు చేసిన సేవకు గుర్తింపుగా.',
      scanToVerify: 'ధృవీకరణకు QR స్కాన్ చేయండి',
      codePrefix: 'కోడ్:',
      signatory1: 'కన్వీనర్, ఇంటాక్ నంద్యాల చాప్టర్',
      signatory2: 'సాంస్కృతిక విభాగ ప్రతినిధి, శ్రీశైల దేవస్థానం',
      footerVerify: 'జారీ తేదీ {{date}}  •  ఆన్‌లైన్‌లో ధృవీకరించండి: /verify-certificate/{{code}}',
    },
  },
  hi: {
    locale: 'hi-IN',
    eventTitle: 'शंखनाद (SHANKHANAADHAM)',
    eventSubtitle: 'राष्ट्रीय शंख महोत्सव 2027',
    eventDates: '05–06 जनवरी 2027',
    eventVenue: 'श्रीशैलम, आंध्र प्रदेश, भारत',
    coordinatedLine: 'इंटैक नंद्याल चैप्टर, श्रीशैल देवस्थानम एवं आंध्र प्रदेश आयुष विभाग के समन्वय से',
    common: {
      yes: 'हाँ',
      no: 'नहीं',
      male: 'पुरुष',
      female: 'महिला',
      other: 'अन्य',
      years: 'वर्ष',
      notRequired: 'आवश्यक नहीं',
      accommodationRequested: 'आवास अनुरोधित (उपलब्धता के अधीन)',
      confirmed: 'पुष्ट',
      pendingReview: 'समीक्षाधीन',
      cancelled: 'रद्द',
    },
    experienceLevels: {
      'Experienced Traditional Practitioner': 'अनुभवी पारंपरिक साधक',
      'Temple / Vaidika Ceremonial Performer': 'मंदिर / वैदिक अनुष्ठान साधक',
      'Cultural / Ensemble Artist': 'सांस्कृतिक / समूह कलाकार',
      'Devotional Enthusiast (Regular Practice)': 'भक्ति साधक (नियमित अभ्यास)',
    },
    reg: {
      docTitle: 'पंजीकरण पुष्टि पत्र',
      docSubject: 'आधिकारिक प्रतिभागी पंजीकरण पुष्टि',
      uniqueIdLabel: 'विशिष्ट प्रतिभागी आईडी',
      statusPrefix: 'स्थिति:',
      ribbonTitle: 'आधिकारिक पंजीकरण पुष्टि पत्र',
      photoUnavailable: 'फोटो उपलब्ध नहीं',
      photoLabel: 'प्रतिभागी का छायाचित्र',
      fields: {
        surname: 'उपनाम',
        fullName: 'पूरा नाम',
        dobAge: 'जन्म तिथि / आयु',
        gender: 'लिंग',
        mobile: 'मोबाइल नंबर',
        email: 'ईमेल पता',
        aadhaar: 'आधार (आंशिक)',
        location: 'स्थान',
        address: 'डाक पता',
        experience: 'शंख वादन अनुभव',
        emergency: 'आपातकालीन संपर्क',
        accommodation: 'आवास',
        physicallyFit: 'शारीरिक रूप से स्वस्थ',
        ownRisk: 'स्व-जोखिम घोषणा',
        registeredOn: 'पंजीकरण तिथि',
      },
      boxHeading: 'पंजीकरण पुष्ट — रिपोर्टिंग एवं प्रतिभागी निर्देश',
      welcomeBody:
        'श्री / श्रीमती {{name}} का श्रीशैलम, आंध्र प्रदेश में आयोजित शंखनाद – राष्ट्रीय शंख महोत्सव 2027 (05–06 जनवरी 2027) में सादर स्वागत है। कृपया रिपोर्टिंग डेस्क से संबंधित सभी पत्राचार हेतु अपनी विशिष्ट प्रतिभागी आईडी ({{id}}) सुरक्षित रखें।',
      instruction1:
        '• कृपया इस मुद्रित या डिजिटल पुष्टि पत्र के साथ मूल सरकारी फोटो पहचान पत्र एवं अपना व्यक्तिगत शंख साथ लाएँ।',
      instruction2:
        '• सूचना: यह दस्तावेज़ केवल पंजीकरण पुष्टि पत्र है और इसे सहभागिता प्रमाणपत्र न माना जाए। स्थल पर भौतिक उपस्थिति सत्यापन के पश्चात प्रमाणपत्र अलग से जारी किए जाएँगे।',
      footerBanner: '॥ शुभं भूयात् ॥  शंखनाद – राष्ट्रीय शंख महोत्सव 2027 | श्रीशैलम',
      generatedFor: 'प्रतिभागी आईडी {{id}} हेतु {{date}} को इलेक्ट्रॉनिक रूप से निर्मित',
    },
    cert: {
      docTitle: 'सहभागिता प्रमाणपत्र',
      docSubject: 'आधिकारिक सहभागिता प्रमाणपत्र',
      heldAtPrefix: 'स्थान:',
      certNoLabel: 'प्रमाणपत्र संख्या',
      idPrefix: 'आईडी:',
      ribbonTitle: 'सहभागिता प्रमाणपत्र',
      photoUnavailable: 'फोटो उपलब्ध नहीं',
      certifyIntro: 'एतद्द्वारा सादर प्रमाणित किया जाता है कि',
      representing: '{{district}}, {{state}} का प्रतिनिधित्व करते हुए',
      citationBody:
        '{{venue}} में आयोजित {{event}} के पारंपरिक शंखनाद समागम में {{dates}} को सत्यापित भौतिक उपस्थिति के साथ सक्रिय सहभागिता की।',
      recognitionLine:
        'भारत की पावन शंखनाद परंपरा के संरक्षण में उनके योगदान के सम्मान में।',
      scanToVerify: 'सत्यापन हेतु QR स्कैन करें',
      codePrefix: 'कोड:',
      signatory1: 'संयोजक, इंटैक नंद्याल चैप्टर',
      signatory2: 'सांस्कृतिक प्रभाग प्रतिनिधि, श्रीशैल देवस्थानम',
      footerVerify: 'जारी तिथि {{date}}  •  ऑनलाइन सत्यापन: /verify-certificate/{{code}}',
    },
  },
  mr: {
    locale: 'mr-IN',
    eventTitle: 'शंखनाद (SHANKHANAADHAM)',
    eventSubtitle: 'राष्ट्रीय शंख महोत्सव २०२७',
    eventDates: '०५–०६ जानेवारी २०२७',
    eventVenue: 'श्रीशैलम, आंध्र प्रदेश, भारत',
    coordinatedLine: 'इंटॅक नंद्याल चॅप्टर, श्रीशैल देवस्थानम् व आंध्र प्रदेश आयुष विभाग यांच्या सहकार्याने',
    common: {
      yes: 'होय',
      no: 'नाही',
      male: 'पुरुष',
      female: 'स्त्री',
      other: 'इतर',
      years: 'वर्षे',
      notRequired: 'आवश्यक नाही',
      accommodationRequested: 'निवास विनंती (उपलब्धतेनुसार)',
      confirmed: 'निश्चित',
      pendingReview: 'पडताळणी प्रलंबित',
      cancelled: 'रद्द',
    },
    experienceLevels: {
      'Experienced Traditional Practitioner': 'अनुभवी पारंपरिक साधक',
      'Temple / Vaidika Ceremonial Performer': 'मंदिर / वैदिक विधी वादक',
      'Cultural / Ensemble Artist': 'सांस्कृतिक / समूह कलाकार',
      'Devotional Enthusiast (Regular Practice)': 'भक्ती साधक (नियमित सराव)',
    },
    reg: {
      docTitle: 'नोंदणी पुष्टीकरण पत्र',
      docSubject: 'अधिकृत सहभागी नोंदणी पुष्टीकरण',
      uniqueIdLabel: 'विशिष्ट सहभागी आयडी',
      statusPrefix: 'स्थिती:',
      ribbonTitle: 'अधिकृत नोंदणी पुष्टीकरण पत्र',
      photoUnavailable: 'छायाचित्र उपलब्ध नाही',
      photoLabel: 'सहभागी छायाचित्र',
      fields: {
        surname: 'आडनाव',
        fullName: 'पूर्ण नाव',
        dobAge: 'जन्मतारीख / वय',
        gender: 'लिंग',
        mobile: 'मोबाईल क्रमांक',
        email: 'ईमेल पत्ता',
        aadhaar: 'आधार (आंशिक)',
        location: 'ठिकाण',
        address: 'पत्रव्यवहाराचा पत्ता',
        experience: 'शंखवादन अनुभव',
        emergency: 'आपत्कालीन संपर्क',
        accommodation: 'निवास व्यवस्था',
        physicallyFit: 'शारीरिकदृष्ट्या सक्षम',
        ownRisk: 'स्व-जबाबदारी घोषणा',
        registeredOn: 'नोंदणी दिनांक',
      },
      boxHeading: 'नोंदणी निश्चित — अहवाल व सहभागी सूचना',
      welcomeBody:
        'श्री / श्रीमती {{name}} यांचे श्रीशैलम, आंध्र प्रदेश येथे आयोजित शंखनाद – राष्ट्रीय शंख महोत्सव २०२७ (०५–०६ जानेवारी २०२७) मध्ये मनःपूर्वक स्वागत आहे. कृपया नोंदणी डेस्कशी संबंधित सर्व व्यवहारांसाठी आपला विशिष्ट सहभागी आयडी ({{id}}) जतन करून ठेवा.',
      instruction1:
        '• कृपया या मुद्रित किंवा डिजिटल पुष्टीकरण पत्रासोबत मूळ शासकीय फोटो ओळखपत्र व आपला वैयक्तिक शंख सोबत आणावा.',
      instruction2:
        '• सूचना: हा दस्तऐवज केवळ नोंदणी पुष्टीकरण पत्र असून यास सहभाग प्रमाणपत्र समजू नये. प्रत्यक्ष उपस्थिती पडताळणीनंतर प्रमाणपत्र स्वतंत्रपणे दिले जाईल.',
      footerBanner: '॥ शुभं भूयात् ॥  शंखनाद – राष्ट्रीय शंख महोत्सव २०२७ | श्रीशैलम',
      generatedFor: 'सहभागी आयडी {{id}} साठी {{date}} रोजी संगणकीय प्रणालीद्वारे निर्मित',
    },
    cert: {
      docTitle: 'सहभाग प्रमाणपत्र',
      docSubject: 'अधिकृत सहभाग प्रमाणपत्र',
      heldAtPrefix: 'ठिकाण:',
      certNoLabel: 'प्रमाणपत्र क्रमांक',
      idPrefix: 'आयडी:',
      ribbonTitle: 'सहभाग प्रमाणपत्र',
      photoUnavailable: 'छायाचित्र उपलब्ध नाही',
      certifyIntro: 'याद्वारे सन्मानपूर्वक प्रमाणित करण्यात येते की',
      representing: '{{district}}, {{state}} यांचे प्रतिनिधित्व करत',
      citationBody:
        '{{venue}} येथे आयोजित {{event}} या पारंपरिक शंखनाद सोहळ्यात {{dates}} रोजी प्रत्यक्ष उपस्थिती पडताळणीसह सक्रिय सहभाग नोंदवला.',
      recognitionLine:
        'भारताच्या पवित्र शंखनाद परंपरेच्या संवर्धनातील त्यांच्या योगदानाबद्दल विशेष सन्मान.',
      scanToVerify: 'पडताळणीसाठी QR स्कॅन करा',
      codePrefix: 'कोड:',
      signatory1: 'संयोजक, इंटॅक नंद्याल चॅप्टर',
      signatory2: 'सांस्कृतिक विभाग प्रतिनिधी, श्रीशैल देवस्थानम्',
      footerVerify: 'वितरण दिनांक {{date}}  •  ऑनलाइन पडताळणी: /verify-certificate/{{code}}',
    },
  },
  kn: {
    locale: 'kn-IN',
    eventTitle: 'ಶಂಖನಾದ (SHANKHANAADHAM)',
    eventSubtitle: 'ರಾಷ್ಟ್ರೀಯ ಶಂಖ ಉತ್ಸವ 2027',
    eventDates: '05–06 ಜನವರಿ 2027',
    eventVenue: 'ಶ್ರೀಶೈಲಂ, ಆಂಧ್ರಪ್ರದೇಶ, ಭಾರತ',
    coordinatedLine: 'ಇಂಟ್ಯಾಕ್ ನಂದ್ಯಾಲ ಚಾಪ್ಟರ್, ಶ್ರೀಶೈಲ ದೇವಸ್ಥಾನಂ ಹಾಗೂ ಆಂಧ್ರಪ್ರದೇಶ ಆಯುಷ್ ಇಲಾಖೆಯ ಸಹಯೋಗದೊಂದಿಗೆ',
    common: {
      yes: 'ಹೌದು',
      no: 'ಇಲ್ಲ',
      male: 'ಪುರುಷ',
      female: 'ಮಹಿಳೆ',
      other: 'ಇತರೆ',
      years: 'ವರ್ಷಗಳು',
      notRequired: 'ಅಗತ್ಯವಿಲ್ಲ',
      accommodationRequested: 'ವಸತಿ ವಿನಂತಿಸಲಾಗಿದೆ (ಲಭ್ಯತೆಗೆ ಒಳಪಟ್ಟಿರುತ್ತದೆ)',
      confirmed: 'ದೃಢೀಕರಿಸಲಾಗಿದೆ',
      pendingReview: 'ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ',
      cancelled: 'ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ',
    },
    experienceLevels: {
      'Experienced Traditional Practitioner': 'ಅನುಭವಿ ಸಾಂಪ್ರದಾಯಿಕ ಶಂಖವಾದಕರು',
      'Temple / Vaidika Ceremonial Performer': 'ದೇವಾಲಯ / ವೈದಿಕ ಆಚರಣಾ ಕಲಾವಿದರು',
      'Cultural / Ensemble Artist': 'ಸಾಂಸ್ಕೃತಿಕ / ಸಮೂಹ ಕಲಾವಿದರು',
      'Devotional Enthusiast (Regular Practice)': 'ಭಕ್ತಿ ಅಭ್ಯಾಸಿಗಳು (ನಿಯಮಿತ ಅಭ್ಯಾಸ)',
    },
    reg: {
      docTitle: 'ನೋಂದಣಿ ದೃಢೀಕರಣ ಪತ್ರ',
      docSubject: 'ಅಧಿಕೃತ ಭಾಗವಹಿಸುವವರ ನೋಂದಣಿ ದೃಢೀಕರಣ',
      uniqueIdLabel: 'ವಿಶಿಷ್ಟ ಭಾಗವಹಿಸುವವರ ಐಡಿ',
      statusPrefix: 'ಸ್ಥಿತಿ:',
      ribbonTitle: 'ಅಧಿಕೃತ ನೋಂದಣಿ ದೃಢೀಕರಣ ಪತ್ರ',
      photoUnavailable: 'ಭಾವಚಿತ್ರ ಲಭ್ಯವಿಲ್ಲ',
      photoLabel: 'ಭಾಗವಹಿಸುವವರ ಭಾವಚಿತ್ರ',
      fields: {
        surname: 'ಮನೆತನದ ಹೆಸರು',
        fullName: 'ಪೂರ್ಣ ಹೆಸರು',
        dobAge: 'ಜನ್ಮ ದಿನಾಂಕ / ವಯಸ್ಸು',
        gender: 'ಲಿಂಗ',
        mobile: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ',
        email: 'ಇಮೇಲ್ ವಿಳಾಸ',
        aadhaar: 'ಆಧಾರ್ (ಮರೆಮಾಚಲಾಗಿದೆ)',
        location: 'ಸ್ಥಳ',
        address: 'ವಿಳಾಸ',
        experience: 'ಶಂಖ ನಾದದ ಅನುಭವ',
        emergency: 'ತುರ್ತು ಸಂಪರ್ಕ',
        accommodation: 'ವಸತಿ',
        physicallyFit: 'ದೈಹಿಕ ಸಾಮರ್ಥ್ಯ',
        ownRisk: 'ಸ್ವಯಂ ಜವಾಬ್ದಾರಿ ಘೋಷಣೆ',
        registeredOn: 'ನೋಂದಣಿ ದಿನಾಂಕ',
      },
      boxHeading: 'ನೋಂದಣಿ ದೃಢೀಕರಿಸಲಾಗಿದೆ — ವರದಿ ಮತ್ತು ಸೂಚನೆಗಳು',
      welcomeBody:
        'ಶ್ರೀ / ಶ್ರೀಮತಿ {{name}} ಅವರನ್ನು ಆಂಧ್ರಪ್ರದೇಶದ ಶ್ರೀಶೈಲಂನಲ್ಲಿ ನಡೆಯುವ ಶಂಖನಾದ – ರಾಷ್ಟ್ರೀಯ ಶಂಖ ಉತ್ಸವ 2027 (05–06 ಜನವರಿ 2027) ಕ್ಕೆ ಗೌರವಪೂರ್ವಕವಾಗಿ ಸ್ವಾಗತಿಸುತ್ತೇವೆ. ದಯವಿಟ್ಟು ಎಲ್ಲಾ ವರದಿ ಕೇಂದ್ರದ ಸಂವಹನಕ್ಕಾಗಿ ನಿಮ್ಮ ವಿಶಿಷ್ಟ ಐಡಿ ({{id}}) ಯನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಇಟ್ಟುಕೊಳ್ಳಿ.',
      instruction1:
        '• ದಯವಿಟ್ಟು ಈ ಮುದ್ರಿತ ಅಥವಾ ಡಿಜಿಟಲ್ ದೃಢೀಕರಣ ಪತ್ರದೊಂದಿಗೆ ಮೂಲ ಸರ್ಕಾರಿ ಫೋಟೋ ಗುರುತಿನ ಚೀಟಿ ಮತ್ತು ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಶಂಖವನ್ನು ತರತಕ್ಕದ್ದು.',
      instruction2:
        '• ಸೂಚನೆ: ಈ ದಾಖಲೆ ಕೇವಲ ನೋಂದಣಿ ದೃಢೀಕರಣ ಪತ್ರವಾಗಿದ್ದು, ಭಾಗವಹಿಸುವಿಕೆ ಪ್ರಮಾಣಪತ್ರವಲ್ಲ. ಸ್ಥಳದಲ್ಲಿ ಭೌತಿಕ ಹಾಜರಾತಿ ಪರಿಶೀಲನೆಯ ನಂತರ ಪ್ರಮಾಣಪತ್ರಗಳನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ನೀಡಲಾಗುವುದು.',
      footerBanner: '॥ ಶುಭಂ ಭೂಯಾತ್ ॥  ಶಂಖನಾದ – ರಾಷ್ಟ್ರೀಯ ಶಂಖ ಉತ್ಸವ 2027 | ಶ್ರೀಶೈಲಂ',
      generatedFor: 'ಭಾಗವಹಿಸುವವರ ಐಡಿ {{id}} ಗಾಗಿ {{date}} ರಂದು ಎಲೆಕ್ಟ್ರಾನಿಕ್ ಆಗಿ ರಚಿಸಲಾಗಿದೆ',
    },
    cert: {
      docTitle: 'ಭಾಗವಹಿಸುವಿಕೆ ಪ್ರಮಾಣಪತ್ರ',
      docSubject: 'ಅಧಿಕೃತ ಭಾಗವಹಿಸುವಿಕೆ ಪ್ರಮಾಣಪತ್ರ',
      heldAtPrefix: 'ಸ್ಥಳ:',
      certNoLabel: 'ಪ್ರಮಾಣಪತ್ರ ಸಂಖ್ಯೆ',
      idPrefix: 'ಐಡಿ:',
      ribbonTitle: 'ಭಾಗವಹಿಸುವಿಕೆ ಪ್ರಮಾಣಪತ್ರ',
      photoUnavailable: 'ಚಿತ್ರ ಲಭ್ಯವಿಲ್ಲ',
      certifyIntro: 'ಈ ಮೂಲಕ ಗೌರವಪೂರ್ವಕವಾಗಿ ಪ್ರಮಾಣೀಕರಿಸುವುದೇನೆಂದರೆ',
      representing: '{{district}}, {{state}} ಪ್ರತಿನಿಧಿಸುತ್ತಾ',
      citationBody:
        '{{venue}} ನಲ್ಲಿ ನಡೆದ {{event}} ಸಾಂಪ್ರದಾಯಿಕ ಶಂಖನಾದ ಸಮಾವೇಶದಲ್ಲಿ {{dates}} ರಂದು ಪರಿಶೀಲಿತ ಭೌತಿಕ ಹಾಜರಾತಿಯೊಂದಿಗೆ ಸಕ್ರಿಯವಾಗಿ ಭಾಗವಹಿಸಿದ್ದಾರೆ.',
      recognitionLine:
        'ಭಾರತದ ಪವಿತ್ರ ಶಂಖನಾದ ಪರಂಪರೆಯನ್ನು ಸಂರಕ್ಷಿಸುವಲ್ಲಿ ಅವರ ಕೊಡುಗೆಯ ಗೌರವಾರ್ಥವಾಗಿ.',
      scanToVerify: 'ಪರಿಶೀಲಿಸಲು QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ',
      codePrefix: 'ಕೋಡ್:',
      signatory1: 'ಸಂಚಾಲಕರು, ಇಂಟ್ಯಾಕ್ ನಂದ್ಯಾಲ ಚಾಪ್ಟರ್',
      signatory2: 'ಸಾಂಸ್ಕೃತಿಕ ವಿಭಾಗದ ಪ್ರತಿನಿಧಿ, ಶ್ರೀಶೈಲ ದೇವಸ್ಥಾನಂ',
      footerVerify: 'ನೀಡಿದ ದಿನಾಂಕ {{date}}  •  ಆನ್‌ಲೈನ್ ಪರಿಶೀಲನೆ: /verify-certificate/{{code}}',
    },
  },
  ta: {
    locale: 'ta-IN',
    eventTitle: 'சங்கநாதம் (SHANKHANAADHAM)',
    eventSubtitle: 'தேசிய சங்கு திருவிழா 2027',
    eventDates: '05–06 ஜனவரி 2027',
    eventVenue: 'ஸ்ரீசைலம், ஆந்திரப் பிரதேசம், இந்தியா',
    coordinatedLine: 'இன்டாக் நந்தியால் கிளை, ஸ்ரீசைல தேவஸ்தானம் மற்றும் ஆந்திரப் பிரதேச ஆயுஷ் துறை ஒருங்கிணைப்பில்',
    common: {
      yes: 'ஆம்',
      no: 'இல்லை',
      male: 'ஆண்',
      female: 'பெண்',
      other: 'மற்றவை',
      years: 'ஆண்டுகள்',
      notRequired: 'தேவையில்லை',
      accommodationRequested: 'தங்குமிடம் கோரப்பட்டது (கிடைப்பதைப் பொறுத்தது)',
      confirmed: 'உறுதி செய்யப்பட்டது',
      pendingReview: 'பரிசீலனையில்',
      cancelled: 'ரத்து செய்யப்பட்டது',
    },
    experienceLevels: {
      'Experienced Traditional Practitioner': 'அனுபவம் வாய்ந்த பாரம்பரிய சாதகர்',
      'Temple / Vaidika Ceremonial Performer': 'கோயில் / வைதீக சடங்கு கலைஞர்',
      'Cultural / Ensemble Artist': 'கலாச்சார / குழு கலைஞர்',
      'Devotional Enthusiast (Regular Practice)': 'பக்தி ஆர்வலர் (வழக்கமான பயிற்சி)',
    },
    reg: {
      docTitle: 'பதிவு உறுதிப்படுத்தல் சீட்டு',
      docSubject: 'அதிகாரப்பூர்வ பங்கேற்பாளர் பதிவு உறுதிப்படுத்தல்',
      uniqueIdLabel: 'தனிப்பட்ட பங்கேற்பாளர் எண்',
      statusPrefix: 'நிலை:',
      ribbonTitle: 'அதிகாரப்பூர்வ பதிவு உறுதிப்படுத்தல் சீட்டு',
      photoUnavailable: 'புகைப்படம் இல்லை',
      photoLabel: 'பங்கேற்பாளர் புகைப்படம்',
      fields: {
        surname: 'குடும்பப் பெயர்',
        fullName: 'முழுப் பெயர்',
        dobAge: 'பிறந்த தேதி / வயது',
        gender: 'பாலினம்',
        mobile: 'கைபேசி எண்',
        email: 'மின்னஞ்சல் முகவரி',
        aadhaar: 'ஆதார் (மறைக்கப்பட்டது)',
        location: 'இடம்',
        address: 'முகவரி',
        experience: 'சங்கு ஊதும் அனுபவம்',
        emergency: 'அவசரத் தொடர்பு',
        accommodation: 'தங்குமிடம்',
        physicallyFit: 'உடல் தகுதி',
        ownRisk: 'சுய பொறுப்பு உறுதிமொழி',
        registeredOn: 'பதிவு செய்யப்பட்ட தேதி',
      },
      boxHeading: 'பதிவு உறுதி செய்யப்பட்டது — அறிக்கை மற்றும் வழிகாட்டுதல்கள்',
      welcomeBody:
        'திரு / திருமதி {{name}} அவர்களை ஆந்திரப் பிரதேசத்தின் ஸ்ரீசைலத்தில் நடைபெறும் சங்கநாதம் – தேசிய சங்கு திருவிழா 2027 (05–06 ஜனவரி 2027) நிகழ்விற்கு அன்புடன் வரவேற்கிறோம். அனைத்து தகவல் மைய தொடர்புகளுக்கும் உங்கள் தனிப்பட்ட எண் ({{id}}) ஐப் பாதுகாப்பாக வைத்திருங்கள்.',
      instruction1:
        '• அச்சிடப்பட்ட அல்லது டிஜிட்டல் உறுதிப்படுத்தல் சீட்டுடன் அசல் அரசு புகைப்பட அடையாள அட்டை மற்றும் உங்கள் தனிப்பட்ட சங்கை கொண்டு வாருங்கள்.',
      instruction2:
        '• அறிவிப்பு: இந்த ஆவணம் பதிவு உறுதிப்படுத்தல் சீட்டு மட்டுமே; இது பங்கேற்பு சான்றிதழ் அல்ல. நிகழ்விடத்தில் நேரடி வருகை சரிபார்க்கப்பட்ட பிறகு சான்றிதழ்கள் தனியாக வழங்கப்படும்.',
      footerBanner: '॥ சுபம் பூயாத் ॥  சங்கநாதம் – தேசிய சங்கு திருவிழா 2027 | ஸ்ரீசைலம்',
      generatedFor: 'பங்கேற்பாளர் எண் {{id}} க்காக {{date}} அன்று மின்னணு முறையில் உருவாக்கப்பட்டது',
    },
    cert: {
      docTitle: 'பங்கேற்பு சான்றிதழ்',
      docSubject: 'அதிகாரப்பூர்வ பங்கேற்பு சான்றிதழ்',
      heldAtPrefix: 'நடைபெற்ற இடம்:',
      certNoLabel: 'சான்றிதழ் எண்',
      idPrefix: 'எண்:',
      ribbonTitle: 'பங்கேற்பு சான்றிதழ்',
      photoUnavailable: 'படம் இல்லை',
      certifyIntro: 'இதன் மூலம் மரியாதையுடன் சான்றளிக்கப்படுவது என்னவென்றால்',
      representing: '{{district}}, {{state}} சார்பில் பங்கேற்று',
      citationBody:
        '{{venue}} இல் நடைபெற்ற {{event}} பாரம்பரிய சங்கநாத சங்கமத்தில் {{dates}} அன்று சரிபார்க்கப்பட்ட நேரடி வருகையுடன் ஆர்வத்துடன் பங்கேற்றார்.',
      recognitionLine:
        'இந்தியாவின் புனித சங்கநாத பாரம்பரியத்தைப் பாதுகாப்பதில் ஆற்றிய பங்களிப்பைப் பாராட்டி.',
      scanToVerify: 'சரிபார்க்க QR ஸ்கேன் செய்யவும்',
      codePrefix: 'குறியீடு:',
      signatory1: 'ஒருங்கிணைப்பாளர், இன்டாக் நந்தியால் கிளை',
      signatory2: 'கலாச்சாரப் பிரிவு பிரதிநிதி, ஸ்ரீசைல தேவஸ்தானம்',
      footerVerify: 'வழங்கப்பட்ட தேதி {{date}}  •  இணையத்தில் சரிபார்க்க: /verify-certificate/{{code}}',
    },
  },
};

export function interpolate(template, vars = {}) {
  return String(template || '').replace(/\{\{(\w+)\}\}/g, (_m, key) =>
    vars[key] !== undefined ? String(vars[key]) : ''
  );
}

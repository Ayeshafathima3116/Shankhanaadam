import intachLogo from '../assets/partners/intach.jpg';
import srisailaLogo from '../assets/partners/srisaila-devasthanam.jpg';
import ayushLogo from '../assets/partners/ayush.jpg';
import apTourismLogo from '../assets/partners/ap-tourism.jpg';
import igncaLogo from '../assets/partners/ignca.jpg';

export const EVENT_META = {
  title: 'SHANKHANAADHAM',
  subtitle: 'National Conch Blowing Festival 2027',
  teluguTitle: 'శంఖనాదం – శ్రీశైలం',
  teluguSubtitle: 'శ్రీ భ్రమరాంబ సమేత శ్రీ మల్లికార్జున స్వామి దేవస్థానం',
  dates: '05–06 January 2027',
  location: 'Srisailam, Andhra Pradesh, India',
  coordination:
    'INTACH Nandyal Chapter, Srisaila Devasthanam, Department of AYUSH, Andhra Pradesh Tourism & IGNCA',
  tagline:
    'Resonating the sacred primordial call of the Shankha across Srisailam — uniting India’s classical conch-blowing heritage, devotion, and cultural fellowship.',
};

export const ORGANIZER_PARTNERS = [
  {
    id: 'intach',
    name: 'INTACH',
    subtitle: 'Nandyal Chapter',
    role: 'Principal Organizer',
    logo: intachLogo,
  },
  {
    id: 'srisaila-devasthanam',
    name: 'Srisaila Devasthanam',
    subtitle: 'Sarvam • Sivam • Satyam',
    role: 'Sacred Host & Co-Organizer',
    logo: srisailaLogo,
  },
  {
    id: 'ayush',
    name: 'Department of AYUSH',
    subtitle: 'Ministry of Health & Family Welfare',
    role: 'Official Health & Wellness Partner',
    logo: ayushLogo,
  },
  {
    id: 'ap-tourism',
    name: 'Andhra Pradesh Tourism',
    subtitle: 'Govt. of Andhra Pradesh',
    role: 'Heritage & Hospitality Sponsor',
    logo: apTourismLogo,
  },
  {
    id: 'ignca',
    name: 'IGNCA',
    subtitle: 'Indira Gandhi National Centre for the Arts',
    role: 'National Cultural Partner',
    logo: igncaLogo,
  },
];

export const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'About the Festival', to: '/about' },
  { label: 'Event Details', to: '/event-details' },
  { label: 'Certificate', to: '/certificate' },
  { label: 'Login', to: '/admin/login' },
  { label: 'Guidelines', to: '/guidelines' },
  { label: 'Gallery', to: '/gallery' },
  { label: 'Contact', to: '/contact' },
];

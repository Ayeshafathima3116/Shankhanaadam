export const SCHEDULE_DAYS = [
  {
    day: 'Day 1',
    date: '05 January 2027 (Tuesday)',
    theme: 'Registration, Festival, IGNCA Seminar & Cultural Programmes',
    statusNote: 'Tentative programme — subject to final confirmation',
    sessions: [
      {
        slot: '7:00 AM – 8:00 AM',
        title: 'Registration Start',
        detail: 'Registration of participants; issuing of ID cards and brochures.',
        status: 'Morning',
      },
      {
        slot: '7:00 AM – 7:30 AM',
        title: 'Breakfast',
        detail: 'Morning breakfast served for registered participants before assembling.',
        status: 'Breakfast',
      },
      {
        slot: '8:00 AM',
        title: 'Assemble at Venue',
        detail: 'All participants assemble at the main venue for seating and alignment.',
        status: 'Reporting',
      },
      {
        slot: '9:00 AM – 10:00 AM',
        title: 'Jyothi Prajwalana',
        detail: 'Traditional ceremonial lamp lighting and inaugural invocation.',
        status: 'Inaugural',
      },
      {
        slot: '10:00 AM',
        title: 'Programme Starts',
        detail:
          'Official commencement of the Conch Blowing Festival (INTACH) and Seminar on Conch (IGNCA).',
        status: 'Main Programme',
      },
      {
        slot: '5:00 PM – 7:00 PM',
        title: 'Temple Darshan',
        detail: 'Special darshan arrangements for all registered participants.',
        status: 'Darshan',
      },
      {
        slot: '5:00 PM – 8:00 PM',
        title: 'Cultural Programmes',
        detail: 'Tribal dances and other cultural performances.',
        status: 'Cultural',
      },
    ],
  },
  {
    day: 'Day 2',
    date: '06 January 2027 (Wednesday)',
    theme: 'Mass Conch Blowing, India Book of Records & Closing Ceremony',
    statusNote: 'Tentative programme — subject to final confirmation',
    sessions: [
      {
        slot: '4:00 AM – 5:00 AM',
        title: 'Conch Blowing Starts',
        detail:
          'All registered participants will participate in a collective mass conch-blowing event at the Temple. Coordinator: Chitte Sridhar (9949625407).',
        status: 'Temple Event',
      },
      {
        slot: '9:00 AM',
        title: 'India Book of Records',
        detail: 'Record attempt by the registered participants.',
        status: 'Record Attempt',
      },
      {
        slot: '11:00 AM',
        title: 'Certificate Presentation & Press Meet',
        detail:
          'Receiving the India Book of Records certificate on the dais, followed by a press meet.',
        status: 'Ceremony',
      },
      {
        slot: '11:30 AM',
        title: 'Prize Distribution',
        detail: 'Distribution of prizes to the festival winners.',
        status: 'Awards',
      },
      {
        slot: '12:00 Noon – 1:30 PM',
        title: 'Concluding Ceremony',
        detail: 'Official closing ceremony of the festival.',
        status: 'Closing',
      },
    ],
  },
];

export const HOSPITALITY_INFO = {
  title: 'Hospitality & Food Schedule',
  detail:
    'Breakfast, lunch, Day 1 dinner and accommodation will be provided to all participants by the Temple. Note: Food availability is strictly only till Jan 6 afternoon lunch — dinner will NOT be served on Jan 6.',
  meals: [
    { name: 'Breakfast', time: '7:00 AM – 7:30 AM' },
    { name: 'Lunch', time: '1:00 PM – 2:30 PM (Till Jan 6)' },
    { name: 'Dinner', time: 'Jan 5 Only (No Dinner Jan 6)' },
  ],
};

export const PARALLEL_ACTIVITIES = [
  {
    number: '01',
    title: 'Conch Exhibition',
    detail: 'Display of different types of conches.',
  },
  {
    number: '02',
    title: 'Departmental Exhibition Stalls',
    detail: 'AYUSH Department • INTACH • Tourism Department',
  },
  {
    number: '03',
    title: 'Cultural Programmes',
    detail: 'Tribal dances and traditional cultural performances on the evening of 5th January.',
  },
];

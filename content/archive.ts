// Earlier work, carried over from the previous version of the site.
// Images live in /public/work/<slug>/<n>.webp.

export type WorkCategory = 'Mobile' | 'Web' | 'Misc';

export type WorkImage = { src: string; width: number; height: number };

export type WorkProject = {
  slug: string;
  name: string;
  category: WorkCategory;
  context: string;
  summary: string;
  points: string[];
  tags: string[];
  links: { label: string; href: string }[];
  images: WorkImage[];
};

export const workCategories: WorkCategory[] = ['Mobile', 'Web', 'Misc'];

export const archive: WorkProject[] = [
  {
    slug: 'bjk-superapp',
    name: 'Beşiktaş SuperApp',
    category: 'Mobile',
    context: 'Via Innovance',
    summary:
      'In-App Purchase subscriptions (Kara Kartal Plus) and 2FA for the BJK SuperApp, in React Native and Zustand. 500K+ downloads on Google Play.',
    points: [],
    tags: ['React Native', 'Zustand', 'In-App Purchase', '2FA'],
    links: [],
    images: [
      { src: '/work/bjk-superapp/1.webp', width: 400, height: 400 },
      { src: '/work/bjk-superapp/2.webp', width: 460, height: 995 },
    ],
  },
  {
    slug: 'ziraat-mobile',
    name: 'Ziraat Katılım Mobile Banking',
    category: 'Mobile',
    context: 'Via Innovance',
    summary:
      'Core modules of the Katılım Mobil app end to end: transfers, account services, QR and bill payments. 1M+ downloads; the app won Honours in Excellence in Mobile App User Experience at Customer Centricity World Series 2026.',
    points: [],
    tags: ['React Native', 'Redux Toolkit', 'RTK Query', 'Banking'],
    links: [
      {
        label: 'Live',
        href: 'https://www.ziraatkatilim.com.tr/bireysel/dijital-bankacilik/katilimmobil',
      },
    ],
    images: [
      { src: '/work/ziraat-mobile/1.webp', width: 400, height: 400 },
      { src: '/work/ziraat-mobile/2.webp', width: 1140, height: 646 },
    ],
  },
  {
    slug: 'lifelink',
    name: 'LifeLink',
    category: 'Mobile',
    context: 'Capstone project',
    summary: 'A React Native app to streamline emergency evacuations during earthquakes.',
    points: [
      'Led the frontend architecture: designed the UI and built the critical navigation features.',
      'Partnered with the backend developer (.NET API) on integration.',
      'My first full-cycle React Native project, from architecture to deployment.',
    ],
    tags: ['React Native', 'Redux', 'Figma', '.NET API'],
    links: [],
    images: [
      { src: '/work/lifelink/1.webp', width: 500, height: 500 },
      { src: '/work/lifelink/2.webp', width: 1200, height: 896 },
      { src: '/work/lifelink/3.webp', width: 1200, height: 900 },
      { src: '/work/lifelink/4.webp', width: 1200, height: 903 },
      { src: '/work/lifelink/5.webp', width: 1200, height: 897 },
      { src: '/work/lifelink/6.webp', width: 1200, height: 900 },
      { src: '/work/lifelink/7.webp', width: 1200, height: 717 },
      { src: '/work/lifelink/8.webp', width: 1200, height: 902 },
      { src: '/work/lifelink/9.webp', width: 1200, height: 893 },
      { src: '/work/lifelink/10.webp', width: 1200, height: 708 },
    ],
  },
  {
    slug: 'confido',
    name: 'Confido',
    category: 'Mobile',
    context: 'Real estate startup',
    summary: 'Architected and built the entire Flutter app as the sole developer.',
    points: [
      'Integrated a Laravel API for the core functionality.',
      'State management with GetX; worked with designers through Zeplin.',
      'Published on iOS and Android; delisted after the company closed.',
    ],
    tags: ['Flutter', 'GetX', 'Laravel'],
    links: [{ label: 'App Store listing', href: 'https://appadvice.com/app/confido/6453164256' }],
    images: [
      { src: '/work/confido/2.webp', width: 553, height: 1200 },
      { src: '/work/confido/3.webp', width: 553, height: 1200 },
      { src: '/work/confido/4.webp', width: 553, height: 1200 },
      { src: '/work/confido/5.webp', width: 553, height: 1200 },
      { src: '/work/confido/6.webp', width: 553, height: 1200 },
    ],
  },
  {
    slug: 'kelebike',
    name: 'Kelebike',
    category: 'Mobile',
    context: 'Campus bike rental',
    summary: 'A campus bike rental app, built twice.',
    points: [
      '2021: cross-platform Flutter app with Firebase backend services.',
      '2022: led the native iOS migration to SwiftUI and rebuilt bike tracking and the rental flow, rendering 40% faster than the Flutter version.',
    ],
    tags: ['Flutter', 'SwiftUI', 'Firebase'],
    links: [{ label: 'GitHub', href: 'https://github.com/Kelebike/kelebike_v2' }],
    images: [
      { src: '/work/kelebike/1.webp', width: 500, height: 500 },
      { src: '/work/kelebike/2.webp', width: 1200, height: 669 },
      { src: '/work/kelebike/3.webp', width: 1200, height: 670 },
      { src: '/work/kelebike/4.webp', width: 1200, height: 681 },
      { src: '/work/kelebike/5.webp', width: 1200, height: 673 },
    ],
  },
  {
    slug: 'ziraat-web',
    name: 'Ziraat Katılım Internet Branch',
    category: 'Web',
    context: 'Via Innovance',
    summary: 'The internet banking web app for Ziraat Katılım, in Next.js and React.',
    points: [],
    tags: ['Next.js', 'React', 'Redux Toolkit', 'Banking'],
    links: [],
    images: [
      { src: '/work/ziraat-web/1.webp', width: 400, height: 400 },
      { src: '/work/ziraat-web/2.webp', width: 1200, height: 638 },
    ],
  },
  {
    slug: 'owubuwu',
    name: 'O wu? Bu wu?',
    category: 'Web',
    context: 'Live quiz game',
    summary:
      'A fast-paced elimination quiz in a "this or that" format. Handled 50K+ concurrent requests on GCP Cloud Run.',
    points: [
      'Led the system architecture and database schema for real-time gameplay.',
      'Built the gameplay flows with WebSockets for live updates and Redux Toolkit for state.',
      'Responsive UI in Tailwind CSS.',
    ],
    tags: ['Next.js', 'Django', 'WebSocket', 'Redux Toolkit', 'Tailwind'],
    links: [{ label: 'Play the archive', href: 'https://owubuwu-archive.vercel.app' }],
    images: [
      { src: '/work/owubuwu/1.webp', width: 500, height: 500 },
      { src: '/work/owubuwu/2.webp', width: 1200, height: 615 },
      { src: '/work/owubuwu/3.webp', width: 1200, height: 665 },
      { src: '/work/owubuwu/4.webp', width: 1200, height: 750 },
      { src: '/work/owubuwu/5.webp', width: 1200, height: 663 },
    ],
  },
  {
    slug: 'fainera',
    name: 'FainEra',
    category: 'Web',
    context: 'Crypto community hub',
    summary:
      'A crypto community portal with project showcases, event tracking and educational resources.',
    points: [],
    tags: ['Next.js', 'TypeScript', 'Django', 'AWS S3'],
    links: [{ label: 'Live', href: 'https://fainera.com' }],
    images: [
      { src: '/work/fainera/1.webp', width: 800, height: 800 },
      { src: '/work/fainera/2.webp', width: 1200, height: 667 },
      { src: '/work/fainera/3.webp', width: 1200, height: 665 },
      { src: '/work/fainera/4.webp', width: 1200, height: 663 },
      { src: '/work/fainera/5.webp', width: 1200, height: 667 },
    ],
  },
  {
    slug: 'troof-agency',
    name: 'TROOF Agency',
    category: 'Web',
    context: 'Agency site',
    summary:
      "A modern landing page for a creative agency's branding and strategy services: clean typography, smooth transitions and a bold hero.",
    points: [],
    tags: ['Next.js', 'Tailwind', 'Framer Motion'],
    links: [{ label: 'Live', href: 'https://troofagency.com' }],
    images: [
      { src: '/work/troof-agency/1.webp', width: 800, height: 754 },
      { src: '/work/troof-agency/2.webp', width: 1200, height: 694 },
      { src: '/work/troof-agency/3.webp', width: 1200, height: 790 },
      { src: '/work/troof-agency/4.webp', width: 1200, height: 680 },
    ],
  },
  {
    slug: 'chanswer',
    name: 'chanswer',
    category: 'Web',
    context: 'Customer service chatbot',
    summary:
      'A full-stack chatbot that automates customer service with the ChatGPT API and Vercel serverless functions.',
    points: [
      "Used OpenAI's tools API so the model can query and update PostgreSQL data on its own.",
    ],
    tags: ['OpenAI', 'LLM', 'PostgreSQL', 'Vercel'],
    links: [{ label: 'Live', href: 'https://chanswer.vercel.app' }],
    images: [
      { src: '/work/chanswer/1.webp', width: 800, height: 351 },
      { src: '/work/chanswer/2.webp', width: 1200, height: 947 },
      { src: '/work/chanswer/3.webp', width: 1200, height: 663 },
    ],
  },
  {
    slug: 'e-muhtar',
    name: 'e-muhtar',
    category: 'Web',
    context: 'Neighbourhood assistant',
    summary:
      'A location-based community assistant that uses OpenAI tools to answer local questions such as outages and events.',
    points: [],
    tags: ['Next.js', 'OpenAI', 'Tailwind'],
    links: [{ label: 'Live', href: 'https://e-muhtar.vercel.app' }],
    images: [
      { src: '/work/e-muhtar/1.webp', width: 744, height: 800 },
      { src: '/work/e-muhtar/2.webp', width: 1023, height: 1200 },
      { src: '/work/e-muhtar/3.webp', width: 1146, height: 1200 },
    ],
  },
  {
    slug: 'predibit',
    name: 'PrediBit',
    category: 'Web',
    context: 'Concept',
    summary: 'A concept Bitcoin prediction market, in the spirit of Polymarket.',
    points: [],
    tags: ['Crypto', 'Prediction market'],
    links: [{ label: 'Live', href: 'https://predibit.vercel.app' }],
    images: [
      { src: '/work/predibit/1.webp', width: 800, height: 516 },
      { src: '/work/predibit/2.webp', width: 1200, height: 667 },
      { src: '/work/predibit/3.webp', width: 1200, height: 668 },
      { src: '/work/predibit/4.webp', width: 1200, height: 763 },
    ],
  },
  {
    slug: 'undersight',
    name: 'UnderSight',
    category: 'Misc',
    context: 'Computer vision',
    summary: 'Automated detection of suspicious objects on vehicle underbodies.',
    points: [
      'Aligns and compares undercarriage images with ORB features, brute-force matching and RANSAC homography.',
      'Accuracy of 100% best case, 85% average and 65% worst case, at about 500 ms per frame.',
    ],
    tags: ['Python', 'OpenCV', 'Image processing'],
    links: [],
    images: [
      { src: '/work/undersight/1.webp', width: 796, height: 800 },
      { src: '/work/undersight/2.webp', width: 1200, height: 904 },
      { src: '/work/undersight/3.webp', width: 1200, height: 887 },
      { src: '/work/undersight/4.webp', width: 1200, height: 876 },
      { src: '/work/undersight/5.webp', width: 1200, height: 838 },
    ],
  },
  {
    slug: 'vtol',
    name: 'Autonomous VTOL System',
    category: 'Misc',
    context: 'Teknofest team',
    summary: 'Vision-based autonomous takeoff and landing for a VTOL aircraft.',
    points: [
      '95% landing accuracy with OpenCV-based vision.',
      '40% fewer navigation errors in Gazebo-simulated environments.',
      'Under 0.5 m positional precision across takeoff and landing; stable hover in winds of 15+ m/s.',
    ],
    tags: ['OpenCV', 'ROS', 'Gazebo'],
    links: [],
    images: [
      { src: '/work/vtol/1.webp', width: 480, height: 640 },
      { src: '/work/vtol/2.webp', width: 917, height: 1200 },
      { src: '/work/vtol/3.webp', width: 675, height: 1200 },
      { src: '/work/vtol/4.webp', width: 641, height: 1200 },
    ],
  },
  {
    slug: 'exchange-rates-api',
    name: 'Exchange Rates REST API',
    category: 'Misc',
    context: 'Backend',
    summary: 'A REST API that pulls rates from two exchange-rate APIs and stores them in MongoDB.',
    points: ['Built and tested with Spring Boot and Postman.'],
    tags: ['Spring Boot', 'MongoDB', 'REST'],
    links: [],
    images: [{ src: '/work/exchange-rates-api/1.webp', width: 1200, height: 904 }],
  },
];

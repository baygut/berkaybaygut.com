export type Role = {
  company: string;
  title: string;
  period: string;
  where?: string;
  summary: string;
  highlights?: string[];
};

export const experience: Role[] = [
  {
    company: 'Keymate',
    title: 'Software Engineer',
    period: '07/2026 to present',
    where: 'Identity and access management. Remote.',
    summary:
      'A large Next.js and React admin console, and the Java, Quarkus and Keycloak services behind it.',
  },
  {
    company: 'Mono Yazılım',
    title: 'Software Developer',
    period: '12/2025 to 03/2026',
    summary:
      'A Flutter social app, a reusable MQTT + MessagePack real-time messaging package, and a Provider to Riverpod migration.',
  },
  {
    company: 'Innovance Consultancy',
    title: 'Software Developer',
    period: '02/2024 to 12/2025',
    where: 'Fintech and banking.',
    summary:
      'BJK SuperApp subscriptions and 2FA (500K+ downloads). Ziraat Katılım internet banking and Katılım Mobil modules (1M+ downloads).',
    highlights: [
      'BJK SuperApp: In-App Purchase subscriptions (Kara Kartal Plus) and 2FA in React Native and Zustand. Among the top-grossing Finance apps on the Turkish App Store.',
      'Ziraat Katılım: internet banking web app in Next.js and React, plus core Katılım Mobil modules: transfers, account services, QR and bill payments.',
      'The mobile app won Honours in Excellence in Mobile App User Experience at Customer Centricity World Series 2026.',
      "Mapped the design team's Figma system to a Storybook component library. Built a back-office headless CMS and Chart.js investment charts.",
      'Reusable white-label authentication flows adopted by EasyCep and Carvak. Raised Jest coverage of a mobile component library from 0 to about 90%.',
    ],
  },
  {
    company: 'Initial Code',
    title: 'Mobile Developer',
    period: '09/2023 to 01/2024',
    summary:
      'Fito, a support app for Beko POS merchants (React Native, Redux Toolkit, accessibility, 50K+ downloads). A Flutter boilerplate with CI/CD adopted internally, and Netmera Flutter SDK features.',
  },
  {
    company: 'Alon Health',
    title: 'Erasmus+ intern',
    period: '06/2023 to 09/2023',
    where: 'Berlin.',
    summary: 'An AI health chatbot in Flutter and a React admin dashboard.',
  },
  {
    company: 'Confido',
    title: 'Mobile Developer',
    period: '02/2023 to 06/2023',
    summary: 'Sole developer of a Flutter real-estate app.',
  },
];

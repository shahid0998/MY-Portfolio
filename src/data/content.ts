// All site content lives here. Edit this file to change text, links and images.
// Anything marked TODO is missing real content: the site shows it as "TODO" so it can't slip through.

export const TODO = 'TODO';

export const site = {
  firstName: 'Shahid',
  lastName: 'Firdous', // shown at the right edge of the home page
  role: 'Web, cloud & AI developer',
  title: 'Shahid Firdous · Web, cloud & AI developer',
  description:
    'Portfolio of Shahid Firdous, a web and cloud developer from Kashmir building practical web, cloud and AI tools.',
  url: 'https://shahid-firdous.vercel.app', // used for SEO and Open Graph links
  ogImage: '/og.png', // TODO: add public/og.png (1200×630)
  email: 'shahidfirdous234@gmail.com',
  phone: '+91 91030 97877',
  location: 'Budgam, Kashmir',
  timeZone: 'Asia/Kolkata',
  portrait: '/portrait.png', // your photo, cut out (transparent PNG)
  aboutPhoto: '', // TODO: add a full-width photo, e.g. '/about.jpg'
  aboutPhotoCaption: 'TODO: caption',
  year: 2026,
};

export const socials = [
  { label: 'GitHub', href: 'https://github.com/shahid0998' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/shahid-firdous-7748941bb/' },
  { label: 'Resume', href: '' }, // TODO: add public/resume.pdf and set href to '/resume.pdf'
];

export const nav = [
  { label: 'Projects', href: '/projects' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

export type Category = 'web' | 'cloud' | 'ai';

export interface Project {
  title: string;
  summary: string;
  category: Category;
  tags: string[];
  year: string;
  status?: string;
  images: { src: string; alt: string }[]; // empty = grey TODO slides
  links: { label: 'Live' | 'Code' | 'Case study'; href: string }[]; // empty href = TODO
}

export const projects: Project[] = [
  {
    title: 'Site Doctor',
    summary:
      'A free cloud agent that does a night round of six live websites, including my client sites. Every morning GitHub Actions opens each site in headless Chrome and checks uptime, SSL, broken links and images, JavaScript errors, WhatsApp buttons, phone layout and speed, then traces every problem to the file and line in the site\'s repo. A local open AI model (Qwen 2.5 7B through Ollama, on the server\'s CPU) investigates with code-search tools and explains the cause and fix. It files one GitHub issue per problem and closes it when the problem is fixed. Running cost: ₹0, with no API keys.',
    category: 'cloud',
    tags: ['GitHub Actions', 'Node.js', 'Chrome DevTools Protocol', 'Ollama', 'AI agent'],
    year: '2026',
    images: [
      { src: '/projects/doctor-ward.webp', alt: 'The ward: each website is a patient on a bedside monitor with ECG trace, health score and response time' },
      { src: '/projects/doctor-chart.webp', alt: 'Patient chart for BuildX: the doctor\'s handwritten note, vital signs and trends' },
      { src: '/projects/doctor-code.webp', alt: 'Problems traced to the exact source lines: a missing logo.svg at index.html:28' },
      { src: '/projects/doctor-issue.webp', alt: 'A GitHub issue filed by Site Doctor with the cause, fix and source location' },
    ],
    links: [
      { label: 'Live', href: 'https://site-doctor-taupe.vercel.app' },
      { label: 'Code', href: 'https://github.com/shahid0998/site-doctor' },
    ],
  },
  {
    title: 'Scope Creep Radar',
    summary:
      'A project-management tool for freelancers. It reads an exported WhatsApp chat with a client, finds every request, checks each one against the agreed scope and revision rounds, and shows how much unpaid work has crept in, in hours, days and rupees. It then writes a polite change request to send back. Rules, not AI: English and Hinglish, every call can be checked or corrected, and the chat never leaves the browser.',
    category: 'web',
    tags: ['JavaScript', 'Canvas', 'Project management', 'Vercel'],
    year: '2026',
    images: [
      { src: '/projects/scope-console.webp', alt: 'Radar console: requests as blips around "the deal", a +57% overrun readout, gauge and unpaid hours' },
      { src: '/projects/scope-radar.webp', alt: 'Hovering a red blip shows a new request: "online payment option", +12 hours' },
      { src: '/projects/scope-log.webp', alt: 'Contact log printed on green-bar paper, each request stamped Agreed, Revision, Extra revision or New request' },
      { src: '/projects/scope-message.webp', alt: 'Change request typed as a telegram, with a Transmit to WhatsApp button' },
    ],
    links: [
      { label: 'Live', href: 'https://scope-creep-radar-jet.vercel.app' },
      { label: 'Code', href: 'https://github.com/shahid0998/-scope-creep-radar' },
    ],
  },
  {
    title: 'Solar business website',
    summary:
      'Paid client project. Website for Kashmir Solar Power, a solar installer in J&K: a gallery of real installs across the valley, and a savings calculator that sizes a system from your monthly bill and works in the PM Surya Ghar subsidy.',
    category: 'web',
    tags: ['TypeScript', 'React', 'TanStack Start', 'Supabase', 'Tailwind CSS'],
    year: '2026',
    status: 'Client project',
    images: [
      { src: '/projects/solar-hero.webp', alt: 'Kashmir Solar Power home page: "Sunlight, engineered for the valley."' },
      { src: '/projects/solar-calculator.webp', alt: 'Savings calculator recommending a 6 kW system with cost and monthly savings' },
      { src: '/projects/solar-projects.webp', alt: 'Gallery of rooftop solar installs in Srinagar, Kupwara and Uwan' },
      { src: '/projects/solar-about.webp', alt: 'About page: "Built by Kashmir. For Kashmir."' },
    ],
    links: [
      { label: 'Live', href: 'https://gowher-solar-panel.vercel.app' },
      { label: 'Code', href: 'https://github.com/shahid0998/gowher-solar-panel' },
      { label: 'Case study', href: '' }, // TODO
    ],
  },
  {
    title: 'Dietrus Kashmiri Honey',
    summary:
      'An online shop for a Kashmiri honey brand with no backend: filter, search and sort products, keep a cart in the browser, and send a ready-made order on WhatsApp.',
    category: 'web',
    tags: ['HTML', 'CSS', 'JavaScript', 'WebP', 'WhatsApp ordering'],
    year: '2026',
    images: [
      { src: '/projects/honey-home.webp', alt: 'Dietrus home page: "Liquid gold from the valleys of Kashmir." over honey jars' },
      { src: '/projects/honey-shop.webp', alt: 'Shop: category filters, search, sort and honey product cards with prices' },
      { src: '/projects/honey-story.webp', alt: 'Our Story page about working with local beekeepers' },
      { src: '/projects/honey-contact.webp', alt: 'Contact form that opens WhatsApp with the message filled in' },
    ],
    links: [
      { label: 'Live', href: 'https://honeywebsite2-main.vercel.app' },
      { label: 'Code', href: 'https://github.com/shahid0998/honey.website2' },
      { label: 'Case study', href: '' }, // TODO
    ],
  },
  {
    title: 'BuildX Structural Engineering',
    summary:
      'Paid client project. Website for BuildX Indian Structural Engineering, a structural retrofitting and rehabilitation firm in Delhi NCR: their services, solutions, past projects and four-step working process on one scrolling page, with an animated hero, number counters and WhatsApp and call buttons.',
    category: 'web',
    tags: ['HTML', 'CSS', 'JavaScript'],
    year: '2026',
    status: 'Client project',
    images: [
      { src: '/projects/buildx-hero.webp', alt: 'BuildX home: "Preserving Structures, Strengthening Futures."' },
      { src: '/projects/buildx-about.webp', alt: 'About section: "A Legacy of Engineering Excellence."' },
      { src: '/projects/buildx-process.webp', alt: 'Process: "How We Work." in four numbered steps' },
      { src: '/projects/buildx-contact.webp', alt: 'Contact: "Let\'s Preserve & Strengthen Your Structures." with office, email, phone and hours' },
    ],
    links: [
      { label: 'Live', href: 'https://build-x-indian-structural-engineeri.vercel.app' },
      { label: 'Code', href: 'https://github.com/shahid0998/BuildX-Indian-Structural-Engineerin' },
      { label: 'Case study', href: '' }, // TODO
    ],
  },
  {
    title: 'Ascend Coaching Centre',
    summary:
      'Demo website for a fictional coaching centre, ready to host on AWS Amplify: classes are set up like a game, with daily missions, XP, a 3D cube and a live timetable that counts down to the next class.',
    category: 'cloud',
    tags: ['HTML', 'CSS', 'JavaScript', 'GSAP', 'AWS Amplify'],
    year: '2026',
    images: [
      { src: '/projects/ascend-home.webp', alt: 'Ascend home page: illustrated sensei with mission, battle and class cards' },
      { src: '/projects/ascend-about.webp', alt: 'About section: "The Ascend System" with a neon cube and four feature cards' },
      { src: '/projects/ascend-timetable.webp', alt: 'Timetable: "Mission Board" with a countdown to the next class' },
      { src: '/projects/ascend-contact.webp', alt: 'Contact section: "Find the base" with a stylised map' },
    ],
    links: [
      { label: 'Live', href: 'https://ascend-website-kohl.vercel.app' },
      { label: 'Code', href: 'https://github.com/shahid0998/Acend-website' },
      { label: 'Case study', href: '' }, // TODO
    ],
  },
  {
    title: 'Large AI models on one machine',
    summary:
      'A team research MVP that runs large AI models on a single machine using quantization and GPU/CPU offload.',
    category: 'ai',
    tags: ['Quantization', 'GPU/CPU offload', 'Research'],
    year: '', // TODO
    status: 'In progress',
    images: [],
    links: [
      { label: 'Code', href: '' }, // TODO
    ],
  },
];

export const bio = [
  'BCA graduate, Lovely Professional University.',
  'I build practical web and cloud tools: sites that real businesses use, and serverless backends that cost almost nothing to run.',
];

export const skills = [
  {
    name: 'Web',
    shape: 'cube',
    text: 'Fast, responsive sites and web apps, from plain HTML to React and Astro.',
    // TODO: confirm this list
    tools: ['HTML & CSS', 'JavaScript', 'TypeScript', 'React', 'Angular', 'Astro', 'GSAP', 'Tailwind CSS'],
  },
  {
    name: 'Cloud',
    shape: 'octahedron',
    text: 'Serverless backends and deployments that stay cheap at small scale.',
    // TODO: confirm this list
    tools: ['AWS Amplify', 'AWS Lambda', 'DynamoDB', 'SNS', 'Supabase', 'Vercel', 'Netlify'],
  },
  {
    name: 'AI',
    shape: 'icosahedron',
    text: 'Running large models on modest hardware.',
    // TODO: confirm this list
    tools: ['Python', 'Quantization', 'GPU/CPU offload'],
  },
];

// Only real numbers you give. Replace each TODO, or delete the row.
export const facts: { value: string; label: string }[] = [
  { value: TODO, label: 'TODO' },
  { value: TODO, label: 'TODO' },
  { value: TODO, label: 'TODO' },
  { value: TODO, label: 'TODO' },
];

// Education and certificates, newest first (from your CV).
export const records = [
  { year: '2023–2026', title: 'Bachelor of Computer Applications', place: 'Lovely Professional University, Punjab' },
  { year: '2024', title: 'Winner, Nexus Showdown', place: 'College gaming club (esports)' },
  { year: '2023', title: 'Winner, Skoar college gaming club', place: 'Powered by Gigabyte (esports)' },
  { year: '2022', title: 'National Pencak Silat Championship 2020–21', place: 'Certificate of participation' },
  { year: '2022', title: 'J&K Pencak Silat Championship 2020–21, bronze', place: 'State level' },
  { year: '2021–2022', title: 'Class 12, Commerce', place: 'Salafia Muslim Institute, Srinagar' },
  { year: '2021', title: 'Certificate of merit', place: 'Pencak Silat Association of J&K, district' },
  { year: '2020', title: 'Certificate of honour, silver', place: 'Pencak Silat Association of J&K, district' },
  { year: '2019–2020', title: 'Class 10', place: 'Agllow Education Institute, Srinagar' },
];

export const hire = {
  endpoint: '', // TODO: Formspree endpoint, e.g. 'https://formspree.io/f/xxxxxxx'
  types: ['Website', 'Web app', 'Online shop', 'Cloud backend', 'AI prototype', 'Other'],
  budgets: ['Under ₹15,000', '₹15,000–40,000', '₹40,000–1,00,000', 'Over ₹1,00,000', 'Not sure yet'], // TODO: your real ranges
  thumbs: ['/projects/solar-hero.webp', '/projects/ascend-home.webp', '/projects/honey-home.webp', '/projects/solar-calculator.webp', '/projects/ascend-about.webp', '/projects/honey-shop.webp'] as string[],
};

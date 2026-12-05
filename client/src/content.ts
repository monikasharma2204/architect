// Public site content. Wording comes from the company profile PDF
// ("Aditya Construction.pdf"). Nothing here is added beyond that document.

export const COMPANY = {
  name: 'Aditya Constructions',
  tagline: 'Always dedicated and devoted',
  address: '101H, A Block Extension, Mahal Yojna, Jagatpura, Jaipur',
  email: 'jainravi39@gmail.com',
  phones: ['+91 98280 89058', '+91 73426 60434'],
};

export const ABOUT_STORY = [
  'We started in 1996 as project coordinator in various factory constructions. We expanded our work, in 2002, towards civil work of individual residential projects. We added interior work for offices, residences and showrooms both as project co-ordinator and contractor.',
  'We are ambitious and dedicated with strong practical and technical skill and range of experience with construction engineering and project management, having a sound knowledge of designing, testing and evaluating a design’s overall effectiveness, cost, reliability, and safety. We are known for completing projects on time and within budget and which ensures professional and personal growth. We are committed towards our work and provide for high quality standard as desired by designers and client.',
];

export const QUOTE = {
  text: 'The journey of our professional life is very simple, we flow as life wants, we accept all ups and downs as natural essences.',
  by: 'Ravi Jain',
};

export const SERVICES = [
  { name: 'Project Management', note: 'Project co-ordination since 1996' },
  { name: 'Civil Construction', note: 'Individual residential projects' },
  { name: 'Interior Execution', note: 'Offices, residences and showrooms' },
  { name: 'Supply of Raw Material', note: '' },
];

export type Category = 'Residential' | 'Restaurants' | 'Showrooms';
export const CATEGORIES: Category[] = ['Residential', 'Restaurants', 'Showrooms'];

export interface WorkProject {
  id: string;
  name: string;
  category: Category;
  featured?: boolean;
  kind: string;
  tagline: string;
  location: string;
  scope: string;
  duration: string;
  photos: string[];
}

const ARCHITECT = 'Sanjay Kothari (Kaleido Studios)';
export const WORK_ARCHITECT = ARCHITECT;

export const PROJECTS: WorkProject[] = [
  {
    id: 'the-tapri',
    category: 'Restaurants',
    name: 'The Tapri',
    kind: 'Restaurant Interior Execution',
    tagline: 'Smells Good Feels Good',
    location: 'C-Scheme',
    scope: 'Interiors',
    duration: '2015',
    photos: ['tapri-1', 'tapri-2', 'tapri-3', 'tapri-4', 'tapri-5'],
  },
  {
    id: 'the-meraaki-kitchen',
    category: 'Restaurants',
    featured: true,
    name: 'The Meraaki Kitchen',
    kind: 'Restaurant',
    tagline: 'Feeling of Different Architectural Spaces',
    location: 'Civil Lines',
    scope: 'Civil work with Interior & Landscape',
    duration: '2016',
    photos: ['meraaki-1', 'meraaki-2', 'meraaki-3', 'meraaki-4', 'meraaki-5'],
  },
  {
    id: 'rajat-agarwal-house',
    category: 'Residential',
    name: 'Rajat Agarwal House',
    kind: 'Residence Interior Execution',
    tagline: 'The Weekend House',
    location: 'NRI Colony',
    scope: 'Interior',
    duration: '2013',
    photos: ['rajat-1', 'rajat-2', 'rajat-3', 'rajat-4', 'rajat-5'],
  },
  {
    id: 'alok-agarwal-house',
    category: 'Residential',
    name: 'Alok Agarwal House',
    kind: 'Residence',
    tagline: 'A Perfect Monsoon House',
    location: 'Gujar ki Thadi, Jaipur',
    scope: 'Interiors and Landscape',
    duration: '2012-13',
    photos: ['alok-1', 'alok-2', 'alok-3', 'alok-4', 'alok-5'],
  },
  {
    id: 'pc-totuka-and-sons',
    category: 'Showrooms',
    featured: true,
    name: "P C Totuka and Son's",
    kind: 'Showroom Interior Execution',
    tagline: 'A Shining Jewellery Store',
    location: 'C-Scheme',
    scope: 'Interiors',
    duration: '2014',
    photos: ['totuka-1', 'totuka-2', 'totuka-3', 'totuka-4', 'totuka-5'],
  },
  {
    id: 'vijay-lodha-house',
    category: 'Residential',
    featured: true,
    name: 'Vijay Lodha House',
    kind: 'Residence Interior Execution',
    tagline: 'A House for a Jeweller with Modern Architecture',
    location: 'Tilak Nagar',
    scope: 'Civil work with Interiors & Landscape',
    duration: '2012-14',
    photos: ['lodha-1', 'lodha-2', 'lodha-3', 'lodha-4', 'lodha-5'],
  },
];

export const photoSrc = (name: string) => `/images/${name}.jpg`;
export const findProject = (id: string | undefined) => PROJECTS.find((p) => p.id === id);

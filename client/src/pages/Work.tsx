const PROJECTS = [
  {
    image: '/images/courtyard-gallery.jpg',
    name: 'The Tapri',
    kind: 'Restaurant Interior Execution',
    tagline: 'Smells Good Feels Good',
    details: [
      ['Location', 'C-Scheme'],
      ['Architect', 'Sanjay Kothari (Kaleido Studios)'],
      ['Client', 'Ankit and Saurabh'],
      ['Scope of work', 'Interiors'],
      ['Duration of project', '2015'],
    ],
  },
  {
    image: '/images/kitchen-detail.jpg',
    name: 'The Meraaki Kitchen',
    kind: 'Restaurant',
    tagline: 'Feeling of Different Architectural Spaces',
    details: [
      ['Location', 'Civil Lines'],
      ['Architect', 'Sanjay Kothari (Kaleido Studios)'],
      ['Client', 'Neha Deepak Shah and Shivha Kothari'],
      ['Scope of work', 'Civil work with Interior & Landscape'],
      ['Duration of project', '2016'],
    ],
  },
  {
    image: '/images/stone-villa.jpg',
    name: 'Rajat Agarwal House',
    kind: 'Residence Interior Execution',
    tagline: 'The Weekend House',
    details: [
      ['Location', 'NRI Colony'],
      ['Architect', 'Sanjay Kothari (Kaleido Studios)'],
      ['Client', 'Rajat Agarwal'],
      ['Scope of work', 'Interior'],
      ['Duration of project', '2013'],
    ],
  },
  {
    image: '/images/garden-pavilion.jpg',
    name: 'Alok Agarwal House',
    kind: 'Residence',
    tagline: 'A Perfect Monsoon House',
    details: [
      ['Location', 'Gujar ki Thadi, Jaipur'],
      ['Architect', 'Sanjay Kothari (Kaleido Studios)'],
      ['Client', 'Alok Agarwal'],
      ['Scope of work', 'Interiors and Landscape'],
      ['Duration of project', '2012-13'],
    ],
  },
  {
    image: '/images/bath-detail.jpg',
    name: "P C Totuka and Son's",
    kind: 'Showroom Interior Execution',
    tagline: 'A Shining Jewellery Store',
    details: [
      ['Location', 'C-Scheme'],
      ['Architect', 'Sanjay Kothari (Kaleido Studios)'],
      ['Client', 'Gautam Totuka'],
      ['Scope of work', 'Interiors'],
      ['Duration of project', '2014'],
    ],
  },
  {
    image: '/images/fjord-house.jpg',
    name: 'Vijay Lodha House',
    kind: 'Residence Interior Execution',
    tagline: 'A House for a Jeweller with Modern Architecture',
    details: [
      ['Location', 'Tilak Nagar'],
      ['Architect', 'Sanjay Kothari (Kaleido Studios)'],
      ['Client', 'Vijay Lodha'],
      ['Scope of work', 'Civil work with Interiors & Landscape'],
      ['Duration of project', '2012-14'],
    ],
  },
];

const PROJECT_LIST = [
  'Maheshwari Public School', 'India Today Fashion Factory', 'Madhuban Prints Pvt Ltd', 'Girdhari Lal Ji',
  'Shelendra Soni', 'Heera Chand Surana', 'Sanjeev Wadhwa', 'Ajay Ji', 'Rita Gangwal', 'K C Mehta',
  'Pinki Sancheti', 'Pinki Toors', '35 Houses in NRI', 'Madan Mohan Gupta', 'Ajay Chopra', 'Surya Jewellers',
  'Vinod Rungta', 'Rakesh Middha Residence', 'Ram Chandra Jewellers', 'Ashish Arora', 'Rakesh Middha Shop',
  "P C Totuka and Son's", 'Parakram Rathore', 'Vijay Bhandari', 'Deep Chand Bhandari', 'Jaipur Club',
  'Subhash Agarwal', 'Vijay Lodha', 'DD Gupta House', 'Acharya Mahapragya Samadhi', 'Arun Palawat Residence',
  'Allen Carer Ins', 'Rajat Agarwal', 'BM Birla Auditorium', "Ahuja's Residence Palm Court", 'Meraaki Kitchens',
  'Wonder Cement', 'Shanti Dhariwal', "P C Totuka and Son's", 'Vishal Baid', 'Pratap Singh Singhvi',
  'NH Ate Restaurant', 'Rajyavardhan Rathore', 'Shuru Stones LLP', 'Marudhar Stones LLP', 'Renu Bhandari',
  'Abhay Kumar Mathur', 'Kishan Ghatiwala', 'Vitromade Healthcare', 'CS Mehta', 'Gautam Totuka',
];

export default function Work() {
  return (
    <main className="page">
      <header className="page-header">
        <p className="eyebrow">Showcase Projects</p>
        <h1>Showcase Projects</h1>
        <p className="page-intro">Photos shown are placeholders until we add the project photographs.</p>
      </header>
      <div className="project-list">
        {PROJECTS.map((p, i) => (
          <article className={`project-row ${i % 2 === 1 ? 'reverse' : ''}`} key={p.name}>
            <div className="project-image">
              <img src={p.image} alt={`${p.name}, ${p.kind} (placeholder photo)`} loading="lazy" />
            </div>
            <div className="project-text">
              <h2>{p.name}</h2>
              <p className="location">{p.kind}</p>
              <p><em>&ldquo;{p.tagline}&rdquo;</em></p>
              {p.details.map(([label, value]) => (
                <p key={label}>
                  <strong>{label}</strong> &ndash; {value}
                </p>
              ))}
            </div>
          </article>
        ))}
      </div>
      <section className="section">
        <h2>List of Projects</h2>
        <ul className="project-names">
          {PROJECT_LIST.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}

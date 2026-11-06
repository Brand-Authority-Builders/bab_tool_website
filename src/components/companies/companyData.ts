export interface Company {
  id: number;
  name: string;
  logo: string;
  address: string;
  description: string;
  website: string;
}

export const companies: Company[] = [
  {
    id: 1,
    name: "Tata Consultancy Services",
    logo: "TCS",
    address: "Tata Consultancy Services, TCS House, Raveline Street, 21 DS Marg, Fort, India",
    description:
      "Tata Consultancy Services (TCS) is the technology partner of choice for industry leading organizations worldwide. Since its inception in 1968, TCS has upheld the highest standards of innovation, engineering excellence, and customer service.",
    website: "https://www.tcs.com",
  },
  {
    id: 2,
    name: "Wipro",
    logo: "W",
    address: "Doddakannelli, Sarjapur Road, India",
    description:
      "Wipro Limited is a leading AI-powered technology services and consulting company focused on building innovative solutions that address clients’ most complex digital transformation needs.",
    website: "https://www.wipro.com",
  },
  {
    id: 3,
    name: "Infosys",
    logo: "I",
    address: "Infosys Limited, Bangalore, Karnataka, 560100, India",
    description:
      "Infosys is a global leader in next-generation digital services and consulting. We enable clients in more than 50 countries to navigate their digital transformation.",
    website: "https://www.infosys.com",
  },
  {
    id: 4,
    name: "HCLTech",
    logo: "HCL",
    address: "Noida, Uttar Pradesh, 201301, India",
    description:
      "HCLTech is a global technology company delivering industry-leading capabilities centered around digital, engineering, cloud and AI.",
    website: "https://www.hcltech.com",
  },
  {
    id: 5,
    name: "Tech Mahindra",
    logo: "TM",
    address: "Pune, Maharashtra, India",
    description:
      "Tech Mahindra offers innovative and customer-centric digital experiences, enabling enterprises to transform and scale their businesses.",
    website: "https://www.techmahindra.com",
  },
];
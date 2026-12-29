/* ==========================================================================
   HireLense — Role Presets, Smart Synonym Dictionary & 25 Sample Resumes
   ========================================================================== */

(function (global) {
  'use strict';

  const DEFAULT_SYNONYMS = {
    'java': ['core java', 'java 8', 'java 11', 'java 17', 'java 21', 'j2ee', 'java se', 'java ee', 'jvm'],
    'logical reasoning': [
      'logical thinking',
      'analytical reasoning',
      'analytical skills',
      'analytical thinking',
      'critical thinking',
      'quantitative aptitude',
      'deductive reasoning',
      'inductive reasoning',
      'aptitude',
      'reasoning',
      'data interpretation'
    ],
    'dsa': ['data structures', 'algorithms', 'data structures and algorithms', 'leetcode', 'competitive programming'],
    'spring boot': ['springboot', 'spring framework', 'spring mvc', 'spring data', 'spring security'],
    'sql': ['mysql', 'postgresql', 'postgres', 'oracle sql', 'sqlite', 'pl/sql', 'ms sql', 'tsql'],
    'javascript': ['js', 'es6', 'ecmascript', 'vanilla js'],
    'react': ['reactjs', 'react.js', 'next.js', 'nextjs'],
    'python': ['py', 'python3', 'django', 'flask', 'fastapi'],
    'communication': ['verbal communication', 'written communication', 'interpersonal skills', 'presentation skills', 'stakeholder communication'],
    'problem solving': ['problem-solving', 'troubleshooting', 'debugging', 'algorithmic thinking'],
    'html': ['html5'],
    'css': ['css3', 'tailwind', 'tailwindcss', 'bootstrap', 'sass', 'scss'],
    'node.js': ['nodejs', 'express.js', 'expressjs'],
    'excel': ['ms excel', 'microsoft excel', 'vlookup', 'pivot table', 'pivot tables', 'spreadsheets'],
    'power bi': ['powerbi', 'tableau', 'data visualization'],
    'machine learning': ['ml', 'deep learning', 'scikit-learn', 'tensorflow', 'pytorch'],
    'recruitment': ['talent acquisition', 'sourcing', 'hiring', 'interviewing', 'shortlisting', 'ats']
  };

  const ROLE_PRESETS = {
    java: {
      label: 'Java Developer Drive',
      mustHave: ['Java', 'Logical Reasoning'],
      bonus: ['Spring Boot', 'SQL', 'DSA', 'Problem Solving', 'Communication'],
      targetCount: 10,
      minScore: 50,
      mustWeight: 75,
    },
    frontend: {
      label: 'Frontend Engineer Drive',
      mustHave: ['React', 'JavaScript'],
      bonus: ['TypeScript', 'HTML', 'CSS', 'REST API', 'Git'],
      targetCount: 8,
      minScore: 55,
      mustWeight: 75,
    },
    data: {
      label: 'Data Analyst Drive',
      mustHave: ['SQL', 'Excel', 'Logical Reasoning'],
      bonus: ['Python', 'Power BI', 'Statistics', 'Communication'],
      targetCount: 10,
      minScore: 55,
      mustWeight: 75,
    },
    fullstack: {
      label: 'Full Stack Developer Drive',
      mustHave: ['JavaScript', 'React', 'Node.js'],
      bonus: ['MongoDB', 'SQL', 'Docker', 'AWS', 'Git'],
      targetCount: 10,
      minScore: 55,
      mustWeight: 70,
    },
    hr: {
      label: 'HR Executive Drive',
      mustHave: ['Recruitment', 'Communication'],
      bonus: ['Excel', 'Onboarding', 'Employee Relations', 'HRIS', 'ATS'],
      targetCount: 6,
      minScore: 50,
      mustWeight: 75,
    },
  };

  function generateSampleResumes() {
    const raw = [
      {
        fileName: 'Aarav_Sharma_Java_Resume.pdf',
        fileType: 'PDF',
        name: 'Aarav Sharma',
        email: 'aarav.sharma@gmail.com',
        phone: '+91 98765 43210',
        experience: 3,
        text: `Aarav Sharma
Senior Java Backend Developer | Bengaluru, India
Email: aarav.sharma@gmail.com | Phone: +91 98765 43210

SUMMARY
Results-driven Backend Engineer with 3+ years of experience building scalable microservices in Java and Spring Boot. Recognized for strong logical reasoning, structured analytical thinking, and crisp problem solving under tight deadlines.

TECHNICAL SKILLS
Languages: Core Java (Java 17), SQL, Python
Frameworks: Spring Boot, Hibernate, Spring Security, REST APIs
Core Strengths: Data Structures and Algorithms (DSA), Logical Reasoning, Quantitative Aptitude, System Design, Communication

EXPERIENCE
Software Engineer — FinEdge Technologies (2023 – Present)
- Designed payment reconciliation microservices using Java 17 and Spring Boot, processing 1.2M daily transactions.
- Optimized PostgreSQL queries and indexing strategies, cutting API latency by 42%.
- Mentored 4 junior developers on clean code, DSA best practices, and logical reasoning during design reviews.

EDUCATION
B.Tech in Computer Science, NIT Surathkal (2019–2023) — 9.1 CGPA`,
      },
      {
        fileName: 'Priya_Verma_Backend.docx',
        fileType: 'DOCX',
        name: 'Priya Verma',
        email: 'priya.verma.dev@outlook.com',
        phone: '+91 98111 22334',
        experience: 2,
        text: `Priya Verma
Java Developer | Pune, India
priya.verma.dev@outlook.com | +91 98111 22334

PROFILE
Software Developer with 2 years of experience in Java, Spring Boot, and MySQL. Cleared top-1% national coding and logical reasoning assessments. Passionate about problem solving and clear team communication.

SKILLS
Java 11, Spring Boot, MySQL, DSA, Git, Docker, JUnit, Logical Reasoning, Analytical Skills, Verbal Communication

WORK EXPERIENCE
Associate Software Engineer — Infosys (2024 – Present)
- Built RESTful APIs in Java and Spring MVC for an insurance claims portal serving 250K users.
- Applied logical reasoning and deductive analysis to diagnose concurrency bugs, reducing production tickets by 35%.
- Participated in Agile sprint planning and stakeholder communication.

ACHIEVEMENTS
- Ranked 142 globally on LeetCode Weekly Contest (500+ DSA problems solved in Java).`,
      },
      {
        fileName: 'Rohan_Mehta_CV.pdf',
        fileType: 'PDF',
        name: 'Rohan Mehta',
        email: 'rohan.mehta99@gmail.com',
        phone: '+91 97654 11223',
        experience: 0,
        text: `Rohan Mehta
B.Tech Graduate | Java & DSA Enthusiast | Jaipur
Email: rohan.mehta99@gmail.com | Phone: +91 97654 11223

OBJECTIVE
Fresher seeking a Java Developer role where I can leverage my core Java knowledge, logical reasoning ability, and strong DSA fundamentals.

SKILLS
Core Java, Java 17, Spring Boot, SQL, MySQL, Data Structures, Algorithms, Logical Reasoning, Quantitative Aptitude, Problem Solving, Communication

PROJECTS
1. Smart Library Management System (Java, Spring Boot, MySQL)
   - Implemented role-based authentication, book issuing workflows, and automated late-fee calculation.
2. Shortest Route Visualizer (Java, DSA)
   - Built Dijkstra and A* pathfinding visualizer showcasing strong logical reasoning and algorithmic optimization.

CERTIFICATIONS
- HackerRank Gold Badge in Java & Problem Solving
- AMCAT Logical Reasoning — 97th Percentile`,
      },
      {
        fileName: 'Ananya_Iyer_Resume.docx',
        fileType: 'DOCX',
        name: 'Ananya Iyer',
        email: 'ananya.iyer@yahoo.com',
        phone: '+91 98450 66778',
        experience: 4,
        text: `Ananya Iyer
Software Engineer II | Chennai, India
ananya.iyer@yahoo.com | +91 98450 66778

EXPERIENCE SUMMARY
4 years of hands-on experience designing distributed enterprise applications using Java, Spring Boot, and Oracle SQL. Known for strong analytical reasoning, attention to detail, and stakeholder communication.

TECHNICAL EXPERTISE
Java SE, J2EE, Spring Boot, Spring Data JPA, Oracle SQL, Kafka, Microservices, DSA, Logical Reasoning, Critical Thinking

CAREER HIGHLIGHTS
- Led migration of a legacy monolith to Java 17 microservices at Zoho Corp, improving deployment frequency by 4x.
- Designed automated anomaly checks leveraging logical reasoning and data interpretation.`,
      },
      {
        fileName: 'Vikram_Patel_Fullstack.pdf',
        fileType: 'PDF',
        name: 'Vikram Patel',
        email: 'vikram.patel.tech@gmail.com',
        phone: '+91 99001 44556',
        experience: 2.5,
        text: `Vikram Patel
Full Stack Developer | Ahmedabad
vikram.patel.tech@gmail.com | +91 99001 44556

SUMMARY
Full Stack engineer with 2.5 years experience working primarily with JavaScript, React, Node.js, and MongoDB. Also familiar with Java basics.

SKILLS
React, JavaScript, Node.js, Express, MongoDB, HTML5, CSS3, REST APIs, Git, Communication

EXPERIENCE
Frontend Developer — WebCraft Studio (2023 – Present)
- Built reusable React component libraries and dashboards with Tailwind CSS.
- Integrated REST APIs and improved Lighthouse performance score from 61 to 96.`,
      },
      {
        fileName: 'Sneha_Nair_Java.pdf',
        fileType: 'PDF',
        name: 'Sneha Nair',
        email: 'sneha.nair@gmail.com',
        phone: '+91 98222 33445',
        experience: 1,
        text: `Sneha Nair
Software Developer | Kochi, India
sneha.nair@gmail.com | +91 98222 33445

ABOUT
1 year experience as a Junior Java Developer at TCS Digital. Passionate about clean backend architecture, logical reasoning, and continuous learning.

SKILLS
Java, Core Java, Spring Boot, SQL, Problem Solving, Logical Reasoning, Written Communication, JUnit

EXPERIENCE
Systems Engineer — TCS (2025 – Present)
- Developed Spring Boot microservices and SQL reporting modules in Java for a banking client.
- Scored 95% in TCS NQT Logical Reasoning and Coding section.`,
      },
      {
        fileName: 'Karthik_Reddy_Resume.docx',
        fileType: 'DOCX',
        name: 'Karthik Reddy',
        email: 'karthik.reddy@gmail.com',
        phone: '+91 96543 21098',
        experience: 3,
        text: `Karthik Reddy
Java & Cloud Engineer | Hyderabad
karthik.reddy@gmail.com | +91 96543 21098

SUMMARY
3+ years building reliable Java services on AWS with Kubernetes and PostgreSQL. Strong logical reasoning, debugging, and analytical skills.

SKILLS
Java 17, Spring Boot, AWS, Docker, Kubernetes, PostgreSQL, SQL, DSA, Logical Reasoning, Analytical Thinking

EXPERIENCE
Backend Engineer — Deloitte India (2023 – Present)
- Delivered tax workflow APIs in Java serving 800+ enterprise clients.
- Resolved complex billing discrepancies through systematic logical reasoning and SQL audits.`,
      },
      {
        fileName: 'Neha_Gupta_DataAnalyst.pdf',
        fileType: 'PDF',
        name: 'Neha Gupta',
        email: 'neha.gupta.analytics@gmail.com',
        phone: '+91 98109 87654',
        experience: 2,
        text: `Neha Gupta
Data Analyst | Gurugram
neha.gupta.analytics@gmail.com | +91 98109 87654

PROFILE
Data Analyst with 2 years experience turning raw sales data into executive dashboards using SQL, Excel, and Power BI. Strong logical reasoning and data interpretation skills.

SKILLS
SQL, Microsoft Excel, Power BI, Tableau, Python, Logical Reasoning, Data Interpretation, Communication`,
      },
      {
        fileName: 'Siddharth_Joshi_JavaDev.pdf',
        fileType: 'PDF',
        name: 'Siddharth Joshi',
        email: 'siddharth.joshi@gmail.com',
        phone: '+91 97300 55443',
        experience: 2,
        text: `Siddharth Joshi
Java Software Engineer | Mumbai
siddharth.joshi@gmail.com | +91 97300 55443

SUMMARY
2 years of experience writing high-throughput Java applications and SQL pipelines. Strong aptitude and logical reasoning backed by competitive programming.

SKILLS
Java, Core Java, Spring Boot, SQL, MySQL, Data Structures and Algorithms, Problem Solving, Aptitude, Logical Reasoning, Communication

EXPERIENCE
Software Engineer — Capgemini (2024 – Present)
- Built microservices with Java 11 and Spring Boot for a European retail supply chain.
- Automated batch reconciliation saving 15 hours/week.`,
      },
      {
        fileName: 'Meera_Krishnan_CV.docx',
        fileType: 'DOCX',
        name: 'Meera Krishnan',
        email: 'meera.krishnan@gmail.com',
        phone: '+91 98950 11234',
        experience: 1,
        text: `Meera Krishnan
Graduate Engineer Trainee | Coimbatore
meera.krishnan@gmail.com | +91 98950 11234

SUMMARY
Computer Science graduate with 1 year internship and full-time experience in Java backend systems. Excels in logical reasoning, deductive analysis, and cross-functional communication.

SKILLS
Java 8, Java 17, Spring Framework, Spring Boot, SQL, DSA, Logical Reasoning, Interpersonal Skills`,
      },
      {
        fileName: 'Aditya_Kapoor_Resume.pdf',
        fileType: 'PDF',
        name: 'Aditya Kapoor',
        email: 'aditya.kapoor@protonmail.com',
        phone: '+91 98711 99887',
        experience: 3,
        text: `Aditya Kapoor
Java Backend Developer | Noida
aditya.kapoor@protonmail.com | +91 98711 99887

EXPERIENCE
3 years experience developing financial software in Java, J2EE, and Spring Boot. Known for rapid troubleshooting, logical reasoning, and clear documentation.

SKILLS
Java, J2EE, Spring Boot, Hibernate, SQL, Redis, Kafka, Logical Reasoning, Problem Solving, DSA, Communication`,
      },
      {
        fileName: 'Tanvi_Deshmukh_UI.pdf',
        fileType: 'PDF',
        name: 'Tanvi Deshmukh',
        email: 'tanvi.deshmukh@gmail.com',
        phone: '+91 99220 33112',
        experience: 2,
        text: `Tanvi Deshmukh
UI/UX & Frontend Developer | Pune
tanvi.deshmukh@gmail.com | +91 99220 33112

SUMMARY
Creative UI engineer with 2 years experience in Figma, React, JavaScript, HTML5, and CSS3. Focused on user research and visual polish.

SKILLS
Figma, React, JavaScript, TypeScript, HTML, CSS, Tailwind CSS, Communication`,
      },
      {
        fileName: 'Arjun_Malhotra_Java.txt',
        fileType: 'TXT',
        name: 'Arjun Malhotra',
        email: 'arjun.malhotra@gmail.com',
        phone: '+91 98188 77665',
        experience: 2,
        text: `Arjun Malhotra
Backend Developer | Delhi
arjun.malhotra@gmail.com | +91 98188 77665

2 years experience in Core Java, Spring Boot, REST APIs, and MySQL.
Core Strengths: Java, Logical Reasoning, Analytical Skills, Problem Solving, DSA.
Built an e-commerce inventory tracker using Java 17 and PostgreSQL.`,
      },
      {
        fileName: 'Ishita_Banerjee_CV.pdf',
        fileType: 'PDF',
        name: 'Ishita Banerjee',
        email: 'ishita.banerjee@gmail.com',
        phone: '+91 98300 44332',
        experience: 0,
        text: `Ishita Banerjee
MCA Fresher | Kolkata
ishita.banerjee@gmail.com | +91 98300 44332

SUMMARY
Passionate fresher with strong academic grounding in Java programming, object-oriented design, and logical reasoning. Awarded top score in campus aptitude test.

SKILLS
Core Java, SQL, Quantitative Aptitude, Logical Reasoning, Critical Thinking, Communication, Git`,
      },
      {
        fileName: 'Manish_Kumar_Python.docx',
        fileType: 'DOCX',
        name: 'Manish Kumar',
        email: 'manish.kumar.ml@gmail.com',
        phone: '+91 97112 66554',
        experience: 3,
        text: `Manish Kumar
Python & Machine Learning Engineer | Bengaluru
manish.kumar.ml@gmail.com | +91 97112 66554

SUMMARY
3 years building ML models and ETL pipelines with Python, FastAPI, scikit-learn, and PostgreSQL. Strong problem solving and analytical thinking.

SKILLS
Python, Machine Learning, FastAPI, SQL, Docker, TensorFlow, Analytical Thinking, Communication`,
      },
      {
        fileName: 'Ritika_Jain_HR.pdf',
        fileType: 'PDF',
        name: 'Ritika Jain',
        email: 'ritika.jain.hr@gmail.com',
        phone: '+91 98290 12345',
        experience: 4,
        text: `Ritika Jain
HR Executive & Talent Acquisition Specialist | Jaipur
ritika.jain.hr@gmail.com | +91 98290 12345

SUMMARY
4 years managing end-to-end IT recruitment, candidate shortlisting, onboarding, and employee engagement.

SKILLS
Recruitment, Talent Acquisition, ATS, Excel, Communication, Interpersonal Skills, Interviewing`,
      },
      {
        fileName: 'Kunal_Singh_JavaOnly.pdf',
        fileType: 'PDF',
        name: 'Kunal Singh',
        email: 'kunal.singh.dev@gmail.com',
        phone: '+91 99554 33221',
        experience: 2,
        text: `Kunal Singh
Java Developer | Lucknow
kunal.singh.dev@gmail.com | +91 99554 33221

SUMMARY
2 years working with Core Java, JSP, Servlets, and Oracle SQL for legacy enterprise maintenance.

SKILLS
Java, J2EE, JSP, Servlets, Oracle SQL, Git, Eclipse`,
      },
      {
        fileName: 'Divya_Menon_QA.docx',
        fileType: 'DOCX',
        name: 'Divya Menon',
        email: 'divya.menon.qa@gmail.com',
        phone: '+91 98401 77889',
        experience: 3,
        text: `Divya Menon
QA Automation Engineer | Bengaluru
divya.menon.qa@gmail.com | +91 98401 77889

SUMMARY
3 years automating web and API testing with Selenium and Java. Strong logical reasoning for edge-case test design and defect analysis.

SKILLS
Java, Selenium WebDriver, TestNG, SQL, REST Assured, Logical Reasoning, Problem Solving, Communication`,
      },
      {
        fileName: 'Nikhil_Rao_Marketing.pdf',
        fileType: 'PDF',
        name: 'Nikhil Rao',
        email: 'nikhil.rao.growth@gmail.com',
        phone: '+91 98800 54321',
        experience: 3,
        text: `Nikhil Rao
Digital Marketing Manager | Hyderabad
nikhil.rao.growth@gmail.com | +91 98800 54321

SKILLS
SEO, Google Ads, Performance Marketing, Meta Ads, Content Strategy, Excel, Communication`,
      },
      {
        fileName: 'Pooja_Chaudhary_Java.pdf',
        fileType: 'PDF',
        name: 'Pooja Chaudhary',
        email: 'pooja.chaudhary@gmail.com',
        phone: '+91 98760 22110',
        experience: 2,
        text: `Pooja Chaudhary
Software Developer | Indore
pooja.chaudhary@gmail.com | +91 98760 22110

PROFILE
2 years experience developing cloud-native Java services with Spring Boot. Strong logical reasoning, analytical reasoning, and clear communication skills.

SKILLS
Java 17, Spring Boot, SQL, MySQL, DSA, Logical Reasoning, Analytical Reasoning, Problem Solving, Presentation Skills`,
      },
      {
        fileName: 'Harsh_Vardhan_DevOps.pdf',
        fileType: 'PDF',
        name: 'Harsh Vardhan',
        email: 'harsh.vardhan.ops@gmail.com',
        phone: '+91 96677 88990',
        experience: 3,
        text: `Harsh Vardhan
DevOps Engineer | Bengaluru
harsh.vardhan.ops@gmail.com | +91 96677 88990

SKILLS
Docker, Kubernetes, Terraform, AWS, Jenkins, Linux, Bash, Python, Problem Solving`,
      },
      {
        fileName: 'Shreya_Kulkarni_Java.docx',
        fileType: 'DOCX',
        name: 'Shreya Kulkarni',
        email: 'shreya.kulkarni@gmail.com',
        phone: '+91 98231 55667',
        experience: 1,
        text: `Shreya Kulkarni
Associate Software Developer | Pune
shreya.kulkarni@gmail.com | +91 98231 55667

SUMMARY
1 year experience at Wipro working on Java microservices and SQL databases. Demonstrated strong logical reasoning, critical thinking, and teamwork.

SKILLS
Core Java, Spring Boot, SQL, Git, Logical Reasoning, Critical Thinking, Communication`,
      },
      {
        fileName: 'Varun_Aggarwal_JS.pdf',
        fileType: 'PDF',
        name: 'Varun Aggarwal',
        email: 'varun.aggarwal@gmail.com',
        phone: '+91 98114 99001',
        experience: 2,
        text: `Varun Aggarwal
JavaScript & Node.js Developer | Chandigarh
varun.aggarwal@gmail.com | +91 98114 99001

NOTE: Experienced in JavaScript, TypeScript, React, Next.js, Node.js, and MongoDB.

SKILLS
JavaScript, TypeScript, React, Next.js, Node.js, MongoDB, Tailwind CSS, Communication`,
      },
      {
        fileName: 'Gaurav_Mishra_Resume.txt',
        fileType: 'TXT',
        name: 'Gaurav Mishra',
        email: 'gaurav.mishra@gmail.com',
        phone: '+91 97555 44112',
        experience: 2,
        text: `Gaurav Mishra
Software Engineer | Bhopal
gaurav.mishra@gmail.com | +91 97555 44112

2 years experience in Java backend engineering with Spring Boot and PostgreSQL.
Known for strong logical reasoning, data structures and algorithms (DSA), and clear verbal communication.`,
      },
      {
        fileName: 'Kavya_Sundaram_Support.pdf',
        fileType: 'PDF',
        name: 'Kavya Sundaram',
        email: 'kavya.sundaram@gmail.com',
        phone: '+91 98412 33456',
        experience: 2,
        text: `Kavya Sundaram
Technical Support Specialist | Chennai
kavya.sundaram@gmail.com | +91 98412 33456

SUMMARY
2 years resolving customer queries, SLA management, ticketing tools, and documentation.

SKILLS
Zendesk, Customer Support, Communication, Excel, Basic SQL, Logical Reasoning`,
      },
    ];

    return raw.map((r, i) => ({
      id: `sample_${Date.now()}_${i}`,
      fileName: r.fileName,
      fileType: r.fileType,
      name: r.name,
      email: r.email,
      phone: r.phone,
      experience: r.experience,
      wordCount: r.text.split(/\s+/).filter(Boolean).length,
      text: r.text,
      status: 'pending',
      notes: '',
      addedAt: Date.now() - (raw.length - i) * 1000,
    }));
  }

  global.SampleData = {
    DEFAULT_SYNONYMS,
    ROLE_PRESETS,
    generateSampleResumes,
  };
})(window);

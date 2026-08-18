/**
 * Seed voor CGI Retail Hiring Studio.
 *
 * Levert:
 *  - demo-gebruikers voor alle vier rollen (1 VP, 3 DCS, recruiters, beheerder)
 *  - de beheerde CGI-standaardtekstblokken
 *  - prioriteitsstandaarden (P1–P4) en keuzelijsten
 *  - één volledig ingevulde voorbeeldvacature: Senior Data & AI Consultant Retail
 *  - twee extra vacatures zodat dashboard, prioriteiten en health iets te tonen hebben
 *
 * LET OP: de inhoud van de standaardtekstblokken is representatief maar niet
 * de definitieve CGI-tekst. HR/beheer vervangt deze in Tekstbibliotheek.
 */
import { PrismaClient } from "@prisma/client";
import { BLOCK_SPECS } from "../src/lib/enums";
import { backCalculateFunnel } from "../src/lib/funnel";
import { DEFAULT_SETTINGS, SETTINGS_KEY } from "../src/lib/settings";

const prisma = new PrismaClient();

const isoWeek = (offsetWeeks = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetWeeks * 7);
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
};

const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(9, 0, 0, 0);
  return d;
};

async function main() {
  console.log("Seed: opschonen…");
  // Verwijderen in afhankelijkheidsvolgorde (SQLite met cascades op Vacancy).
  await prisma.changeLog.deleteMany();
  await prisma.vacancy.deleteMany();
  await prisma.standardTextBlock.deleteMany();
  await prisma.priorityDefault.deleteMany();
  await prisma.picklistOption.deleteMany();
  await prisma.appSetting.deleteMany();
  await prisma.user.deleteMany();

  // -------------------------------------------------------------------------
  // Gebruikers
  // -------------------------------------------------------------------------
  console.log("Seed: gebruikers…");
  const users = await Promise.all(
    [
      {
        name: "Marieke de Groot",
        email: "vp@cgi-demo.nl",
        role: "VP",
        jobTitle: "VP Retail & Consumer Services",
      },
      {
        name: "Sanne Vermeer",
        email: "dcs.data@cgi-demo.nl",
        role: "DCS",
        jobTitle: "Director Consulting Services — Data & AI",
      },
      {
        name: "Joost Bakker",
        email: "dcs.commerce@cgi-demo.nl",
        role: "DCS",
        jobTitle: "Director Consulting Services — Commerce & Supply Chain",
      },
      {
        name: "Fatima El Amrani",
        email: "dcs.managed@cgi-demo.nl",
        role: "DCS",
        jobTitle: "Director Consulting Services — Managed Services",
      },
      {
        name: "Tom Hendriks",
        email: "recruiter1@cgi-demo.nl",
        role: "RECRUITER",
        jobTitle: "Senior Recruiter Retail",
      },
      {
        name: "Laura Peters",
        email: "recruiter2@cgi-demo.nl",
        role: "RECRUITER",
        jobTitle: "Recruiter Retail & Consumer Services",
      },
      {
        name: "Ramon Visser",
        email: "beheer@cgi-demo.nl",
        role: "ADMIN",
        jobTitle: "Recruitmentlead / applicatiebeheerder",
      },
    ].map((u) => prisma.user.create({ data: u })),
  );

  const byEmail = (e: string) => users.find((u) => u.email === e)!;
  const vp = byEmail("vp@cgi-demo.nl");
  const dcsData = byEmail("dcs.data@cgi-demo.nl");
  const dcsCommerce = byEmail("dcs.commerce@cgi-demo.nl");
  const dcsManaged = byEmail("dcs.managed@cgi-demo.nl");
  const recruiterTom = byEmail("recruiter1@cgi-demo.nl");
  const recruiterLaura = byEmail("recruiter2@cgi-demo.nl");
  const admin = byEmail("beheer@cgi-demo.nl");

  // -------------------------------------------------------------------------
  // Instellingen, prioriteitsstandaarden, keuzelijsten
  // -------------------------------------------------------------------------
  console.log("Seed: instellingen en prioriteitsstandaarden…");
  await prisma.appSetting.create({
    data: {
      key: SETTINGS_KEY,
      category: "PROCESS",
      label: "Procesinstellingen",
      value: JSON.stringify(DEFAULT_SETTINGS),
    },
  });

  await prisma.priorityDefault.createMany({
    data: [
      {
        level: "P1_CRITICAL",
        label: "P1 — Kritiek",
        description:
          "Direct gekoppeld aan een klantcommitment, raakt omzet of klantcontinuïteit, harde startdeadline, vraagt directe managementaandacht.",
        vpApprovalRequired: true,
        activeSourcingFromDayOne: true,
        discussEveryMonday: true,
        midweekPulse: true,
        feedbackSlaHours: 24,
        firstRecalibrationDays: 5,
        reviewCadence: "WEEKLY",
        minPipelinePerHire: 5,
        sortOrder: 1,
      },
      {
        level: "P2_HIGH",
        label: "P2 — Hoog",
        description:
          "Belangrijk voor geplande groei, moet binnen afzienbare tijd ingevuld worden, concrete startdatum, vereist actieve sourcing.",
        vpApprovalRequired: false,
        activeSourcingFromDayOne: true,
        discussEveryMonday: true,
        midweekPulse: false,
        feedbackSlaHours: 48,
        firstRecalibrationDays: 10,
        reviewCadence: "WEEKLY",
        minPipelinePerHire: 4,
        sortOrder: 2,
      },
      {
        level: "P3_STANDARD",
        label: "P3 — Standaard",
        description:
          "Reguliere, goedgekeurde vacature. Combinatie van inbound en gerichte sourcing; alleen uitgebreid bespreken bij afwijkingen.",
        vpApprovalRequired: false,
        activeSourcingFromDayOne: false,
        discussEveryMonday: true,
        midweekPulse: false,
        feedbackSlaHours: 72,
        firstRecalibrationDays: 15,
        reviewCadence: "WEEKLY",
        minPipelinePerHire: 3,
        sortOrder: 3,
      },
      {
        level: "P4_PIPELINE",
        label: "P4 — Pipeline",
        description:
          "Toekomstige of verwachte personeelsbehoefte. Talent mapping en targetprofielen verzamelen; maandelijkse review.",
        vpApprovalRequired: false,
        activeSourcingFromDayOne: false,
        discussEveryMonday: false,
        midweekPulse: false,
        feedbackSlaHours: 120,
        firstRecalibrationDays: 30,
        reviewCadence: "MONTHLY",
        minPipelinePerHire: 2,
        sortOrder: 4,
      },
    ],
  });

  const picklists: { listKey: string; values: string[] }[] = [
    {
      listKey: "businessUnit",
      values: [
        "Retail Consulting",
        "Consumer Services",
        "Managed Services Retail",
        "Commerce & Supply Chain",
        "Data & AI Retail",
      ],
    },
    {
      listKey: "location",
      values: ["Amsterdam", "Rotterdam", "Utrecht", "Eindhoven", "Den Haag", "Arnhem"],
    },
    {
      listKey: "language",
      values: ["Nederlands", "Engels", "Duits", "Frans"],
    },
    {
      listKey: "educationLevel",
      values: ["MBO", "HBO", "WO bachelor", "WO master"],
    },
    {
      listKey: "sector",
      values: [
        "Food retail",
        "Non-food retail",
        "E-commerce",
        "Fashion",
        "Wholesale",
        "FMCG",
        "Logistiek",
        "Consultancy",
      ],
    },
    {
      listKey: "interviewStage",
      values: [
        "Recruiterscreen",
        "Hiring-managerinterview",
        "Verdiepend gesprek of case",
        "Finaal gesprek",
        "Arbeidsvoorwaardengesprek",
      ],
    },
  ];
  for (const list of picklists) {
    await prisma.picklistOption.createMany({
      data: list.values.map((v, i) => ({
        listKey: list.listKey,
        value: v,
        labelNl: v,
        sortOrder: i,
      })),
    });
  }

  // -------------------------------------------------------------------------
  // CGI-standaardtekstblokken
  // -------------------------------------------------------------------------
  console.log("Seed: CGI-tekstbibliotheek…");
  const standardBlocks = [
    {
      blockId: "CGI-STD-LANGUAGE-NOTICE",
      name: "Taalnotice",
      category: "NOTICE",
      contentNl:
        "Voor deze functie is professionele beheersing van het Nederlands noodzakelijk, omdat je zelfstandig met Nederlandse klanten en stakeholders werkt. Een deel van de gespreksprocedure vindt daarom in het Nederlands plaats.",
      contentEn:
        "This role requires professional proficiency in Dutch, as you will work independently with Dutch clients and stakeholders. Part of the interview process will therefore be conducted in Dutch.",
      shortContentNl:
        "Voor deze functie is professionele beheersing van het Nederlands noodzakelijk.",
      shortContentEn: "Professional proficiency in Dutch is required for this role.",
      allowedChannels: JSON.stringify(["WEBSITE", "LINKEDIN_JOB", "JOB_PLATFORM"]),
    },
    {
      blockId: "CGI-STD-SCREENING-NOTICE",
      name: "Screeningnotice",
      category: "NOTICE",
      contentNl:
        "Een pre-employment screening is onderdeel van onze standaardprocedure. Wij informeren je hierover tijdig in het proces.",
      contentEn:
        "A pre-employment screening is part of our standard procedure. We will inform you about this in good time during the process.",
      allowedChannels: JSON.stringify(["WEBSITE", "JOB_PLATFORM"]),
    },
    {
      blockId: "CGI-STD-TEAM-RETAIL-CONSULTING",
      name: "Teamtekst Retail Consulting",
      category: "TEAM",
      contentNl:
        "Je komt terecht in het Retail & Consumer Services consultingteam van CGI Nederland. Wij werken voor toonaangevende retailers en consumentenmerken aan vraagstukken op het snijvlak van commercie, supply chain, data en technologie. Het team combineert domeinkennis met uitvoeringskracht: we adviseren én realiseren.",
      contentEn:
        "You will join the Retail & Consumer Services consulting team at CGI Netherlands. We work with leading retailers and consumer brands on questions at the intersection of commerce, supply chain, data and technology. The team combines domain knowledge with delivery power: we advise and we build.",
      shortContentNl:
        "Je komt terecht in het Retail & Consumer Services consultingteam van CGI Nederland, dat werkt voor toonaangevende retailers en consumentenmerken.",
      allowedChannels: JSON.stringify(["WEBSITE", "LINKEDIN_JOB", "JOB_PLATFORM"]),
    },
    {
      blockId: "CGI-STD-TEAM-MANAGED-SERVICES",
      name: "Teamtekst Managed Services",
      category: "TEAM",
      contentNl:
        "Je komt terecht in het Managed Services team van CGI Retail & Consumer Services. Wij nemen de verantwoordelijkheid voor het beheer en de doorontwikkeling van bedrijfskritische retailplatformen, met vaste teams, duidelijke afspraken en meetbare dienstverlening.",
      contentEn:
        "You will join the Managed Services team within CGI Retail & Consumer Services. We take responsibility for running and evolving business-critical retail platforms, with stable teams, clear agreements and measurable service delivery.",
      allowedChannels: JSON.stringify(["WEBSITE", "LINKEDIN_JOB"]),
    },
    {
      blockId: "CGI-STD-WHY-RCS",
      name: "Waarom CGI Retail & Consumer Services",
      category: "EMPLOYER_BRANDING",
      contentNl:
        "Bij CGI ben je meer dan medewerker: als CGI Partner word je mede-eigenaar via ons aandelenparticipatieplan en deel je in de resultaten die we samen behalen. Binnen Retail & Consumer Services werk je in een team dat groot genoeg is voor complexe internationale programma's en klein genoeg om je te kennen. Je krijgt ruimte om je eigen expertise te ontwikkelen, met een leidinggevende die je loopbaan actief begeleidt.",
      contentEn:
        "At CGI you are more than an employee: as a CGI Partner you become a co-owner through our share purchase plan and share in the results we achieve together. Within Retail & Consumer Services you work in a team large enough for complex international programmes and small enough to know you. You get room to develop your own expertise, with a manager who actively supports your career.",
      shortContentNl:
        "Bij CGI word je als CGI Partner mede-eigenaar via ons aandelenparticipatieplan en werk je in een team dat je persoonlijk kent.",
      allowedChannels: JSON.stringify(["WEBSITE", "LINKEDIN_JOB", "REFERRAL", "JOB_PLATFORM"]),
    },
    {
      blockId: "CGI-STD-DIVERSITY",
      name: "Diversiteit en inclusie",
      category: "COMPLIANCE",
      contentNl:
        "CGI is een inclusieve werkgever. Wij selecteren op vakinhoud, ervaring en aantoonbaar resultaat. Wij verwelkomen sollicitaties van iedereen die aan de functievereisten voldoet en zorgen voor een selectieproces waarin iedereen dezelfde kansen krijgt. Heb je een aanpassing nodig om goed deel te kunnen nemen aan het proces? Laat het ons weten.",
      contentEn:
        "CGI is an inclusive employer. We select on professional content, experience and demonstrable results. We welcome applications from everyone who meets the role requirements and provide a selection process in which everyone has the same opportunities. If you need an adjustment to participate fully, please let us know.",
      allowedChannels: JSON.stringify(["WEBSITE", "LINKEDIN_JOB", "JOB_PLATFORM"]),
    },
    {
      blockId: "CGI-STD-BENEFITS-FULL",
      name: "Volledige arbeidsvoorwaarden",
      category: "BENEFITS",
      contentNl: [
        "Wij bieden je:",
        "- een marktconform salaris, afgestemd op je kennis en ervaring;",
        "- deelname aan het CGI-aandelenparticipatieplan, waarbij CGI jouw inleg aanvult;",
        "- winstdeling op basis van het resultaat van CGI;",
        "- een goede pensioenregeling;",
        "- 25 vakantiedagen met de mogelijkheid om dagen bij te kopen;",
        "- een mobiliteitsbudget of leaseauto, afhankelijk van je rol;",
        "- een laptop en telefoon;",
        "- een persoonlijk opleidingsbudget en toegang tot de CGI Academy;",
        "- een leidinggevende die je loopbaan actief begeleidt;",
        "- hybride werken, in overleg met je team en de klant.",
      ].join("\n"),
      contentEn: [
        "We offer you:",
        "- a competitive salary, matched to your knowledge and experience;",
        "- participation in the CGI share purchase plan, with a CGI contribution on top of yours;",
        "- profit participation based on CGI results;",
        "- a solid pension scheme;",
        "- 25 holidays, with the option to purchase additional days;",
        "- a mobility budget or lease car, depending on your role;",
        "- a laptop and phone;",
        "- a personal training budget and access to the CGI Academy;",
        "- a manager who actively supports your career;",
        "- hybrid working, in consultation with your team and the client.",
      ].join("\n"),
      shortContentNl:
        "Marktconform salaris, aandelenparticipatie, winstdeling, goede pensioenregeling, 25 vakantiedagen, mobiliteitsbudget, persoonlijk opleidingsbudget en hybride werken.",
      shortContentEn:
        "Competitive salary, share participation, profit sharing, solid pension, 25 holidays, mobility budget, personal training budget and hybrid working.",
      allowedChannels: JSON.stringify(["WEBSITE", "LINKEDIN_JOB", "JOB_PLATFORM"]),
    },
    {
      blockId: "CGI-STD-CTA",
      name: "Call-to-action",
      category: "PROCESS",
      contentNl:
        "Herken je jezelf in deze rol? Solliciteer dan via de button. Wij nemen binnen vijf werkdagen contact met je op.",
      contentEn:
        "Do you recognise yourself in this role? Apply via the button. We will contact you within five business days.",
      allowedChannels: JSON.stringify(["WEBSITE", "LINKEDIN_JOB", "JOB_PLATFORM"]),
    },
    {
      blockId: "CGI-STD-CONTACT",
      name: "Contactblok",
      category: "PROCESS",
      contentNl:
        "Heb je vragen over deze vacature of over de procedure? Neem dan contact op met de recruiter die bij deze vacature staat vermeld. Wij denken graag met je mee, ook als je nog niet zeker weet of de rol past.",
      contentEn:
        "Do you have questions about this vacancy or the procedure? Please contact the recruiter listed with this vacancy. We are happy to think along with you, even if you are not yet sure whether the role fits.",
      allowedChannels: JSON.stringify(["WEBSITE", "LINKEDIN_JOB", "JOB_PLATFORM"]),
    },
    {
      blockId: "CGI-STD-ACQUISITION",
      name: "Acquisitietekst",
      category: "COMPLIANCE",
      contentNl:
        "Acquisitie naar aanleiding van deze vacature wordt niet op prijs gesteld.",
      contentEn: "Agency calls in response to this vacancy are not appreciated.",
      allowedChannels: JSON.stringify(["WEBSITE", "JOB_PLATFORM"]),
    },
    {
      blockId: "CGI-STD-LINKEDIN-CODE",
      name: "LinkedIn-code",
      category: "TECHNICAL",
      contentNl: "#LI-Hybrid #CGIRetail",
      contentEn: "#LI-Hybrid #CGIRetail",
      allowedChannels: JSON.stringify(["LINKEDIN_JOB", "LINKEDIN_POST"]),
    },
  ];

  const createdBlocks = await Promise.all(
    standardBlocks.map((b) =>
      prisma.standardTextBlock.create({
        data: { ...b, owner: "HR / Recruitmentlead", version: 1, active: true },
      }),
    ),
  );
  const blockByFunctionalId = new Map(createdBlocks.map((b) => [b.blockId, b]));

  // -------------------------------------------------------------------------
  // Voorbeeldvacature: Senior Data & AI Consultant Retail (P2)
  // -------------------------------------------------------------------------
  console.log("Seed: voorbeeldvacature Senior Data & AI Consultant Retail…");

  const vacancy = await prisma.vacancy.create({
    data: {
      internalId: "CGI-RCS-2026-014",
      publicTitle: "Senior Data & AI Consultant Retail",
      internalRole: "Consultant — Senior Consultant (Data & AI)",
      businessUnit: "Data & AI Retail",
      dcsId: dcsData.id,
      hiringManagerId: dcsData.id,
      recruiterId: recruiterTom.id,
      status: "ACTIVE",
      atsVacancyId: "REQ-2026-1148",
      atsVacancyUrl: "https://ats.example.com/req/REQ-2026-1148",
      linkedInJobUrl: "https://www.linkedin.com/jobs/view/0000000000",
      need: {
        create: {
          hires: 2,
          seniority: "SENIOR",
          newOrReplace: "NEW",
          desiredStartDate: inDays(75),
          latestStartDate: inDays(135),
          salaryMin: 5800,
          salaryMax: 7400,
          contractType: "PERMANENT",
          hoursPerWeek: 40,
          location: "Amsterdam",
          workModel: "HYBRID",
          onsiteDays: 3,
          travelRequired: true,
          travelNotes:
            "Reizen binnen Nederland naar klantlocaties in Amsterdam, Utrecht en Rotterdam; incidenteel een dag naar een Europese klantvestiging.",
          whyNeeded:
            "Twee nieuwe retailklanten hebben een meerjarig data- en AI-programma gegund. Het huidige team heeft geen capaciteit om beide programma's inhoudelijk te leiden.",
          impactIfUnfilled:
            "Bij het niet tijdig invullen kan CGI de afgesproken programmastart in Q4 niet halen. Dat raakt de gecommitteerde omzet en zet de relatie met een nieuwe klant onder druk.",
          headcountApproved: true,
          budgetApproved: true,
        },
      },
      priority: {
        create: {
          level: "P2_HIGH",
          reason:
            "Belangrijk voor geplande groei van de Data & AI-praktijk en gekoppeld aan twee gegunde programma's met een concrete startdatum. Geen harde contractuele boeteclausule, daarom P2 en niet P1.",
          setById: dcsData.id,
          setByName: dcsData.name,
          reviewDate: inDays(21),
          vpApproved: false,
          businessDeadline: inDays(90),
          revenueCritical: true,
        },
      },
      publicationConfig: {
        create: {
          language: "NL",
          mentionHiringManager: false,
          mentionRecruiter: true,
          includeSalary: false,
          coverLetterRequired: false,
          cvRequired: true,
          portfolioRequired: false,
          includeClosingDate: false,
          tone: "BUSINESS",
          length: "NORMAL",
          channels: JSON.stringify(["WEBSITE", "LINKEDIN_JOB", "LINKEDIN_POST", "REFERRAL"]),
          autoAppendStandardBlocks: true,
        },
      },
      attractiveness: {
        create: {
          whatToBuild:
            "Je bouwt de retail-propositie voor Data & AI verder uit en zet twee nieuwe klantprogramma's inhoudelijk op de rails.",
          autonomy:
            "Je bent inhoudelijk eindverantwoordelijk voor je eigen klanttraject en bepaalt samen met de klant de roadmap.",
          professionalGrowth:
            "Doorgroei richting Lead Consultant of Solution Architect, met begeleiding van de DCS en toegang tot de CGI Academy.",
          technologies:
            "Azure Data Platform, Databricks, dbt, Python, en toepassing van generatieve AI in retailprocessen zoals forecasting, assortiment en klantinteractie.",
          clientEnvironment:
            "Twee toonaangevende Nederlandse retailers: één food retailer met een omnichannel-transformatie en één non-food retailer die zijn datafundament opnieuw inricht.",
          careerPath:
            "Binnen twee jaar kun je doorgroeien naar Lead Consultant met verantwoordelijkheid voor een klantportfolio.",
          differentiator:
            "Je werkt niet aan losse analyses maar aan een meerjarig programma waarin advies en realisatie samenkomen, met directe toegang tot de directie van de klant.",
          publicNotes:
            "Wij noemen de klantnamen niet in de vacature; in het gesprek vertellen we er graag meer over.",
        },
      },
      candidateProfile: {
        create: {
          sponsorshipAvailable: false,
          sponsorshipNotes:
            "Voor deze vacature is geen visumsponsoring beschikbaar. Voor andere vacatures kan dit anders zijn; dit wordt per vacature vastgesteld.",
          workRightRequiredAtStart: true,
          mustBeBasedInNL: true,
          desiredRegion: "Randstad",
          specificArea: "Amsterdam, Utrecht, Rotterdam",
          availableFrom: inDays(60),
          onsitePresenceRequired:
            "Beschikbaar om gemiddeld drie dagen per week op klantlocaties in Amsterdam, Utrecht en Rotterdam te werken.",
          onsiteDays: 3,
          travelWillingness:
            "Bereid tot reizen binnen Nederland; incidenteel een dag naar het buitenland.",
          internationalTravel: false,
          availabilityPublic: true,
          educationRequired: true,
          educationLevel: "WO master",
          educationField: "Econometrie, Informatica, Business Analytics of Data Science",
          educationAltFields:
            "Technische Bedrijfskunde, Artificial Intelligence, Wiskunde",
          equivalentExperienceAllowed: true,
          educationPublic: true,
          educationImportance: "PREFERENCE",
          minYearsExperience: 6,
          yearsIsHardRequirement: false,
          desiredSectors: "Food retail, Non-food retail, E-commerce, FMCG, Consultancy",
          retailExperienceRequired: true,
          retailExperienceType:
            "Ervaring met retailprocessen zoals forecasting, assortiment, pricing, supply chain of omnichannel klantdata.",
          consultancyExperienceRequired: true,
          desiredCurrentTitles:
            "Senior Data Consultant, Data & AI Consultant, Analytics Consultant, Lead Data Scientist, Senior Data Engineer",
          alternativeTitles:
            "Data Science Lead, Business Intelligence Consultant, Product Owner Data, Analytics Translator, Solution Architect Data",
          desiredPreviousTitles: "Data Scientist, Data Engineer, Business Analyst",
          desiredEmployers:
            "Accenture, Capgemini, Deloitte, Sopra Steria, Devoteam, Xebia, Ahold Delhaize, Jumbo, Coolblue, Action, HEMA",
          alternativeSectors: "Logistiek, Wholesale, Telecom, Financiële dienstverlening",
          achievedResults:
            "Aantoonbaar een datagedreven verandering geleid die tot meetbaar resultaat leidde, bijvoorbeeld een verbeterde forecastnauwkeurigheid of een succesvol in productie genomen AI-oplossing.",
          desiredComplexity:
            "Programma's met meerdere stakeholders bij de klant, een looptijd van minimaal een jaar en een team van vijf tot vijftien mensen.",
          experiencePublic: true,
          languages: {
            create: [
              {
                language: "Nederlands",
                importance: "MUST_HAVE",
                speaking: "C1",
                writing: "C1",
                reading: "C1",
                businessReason:
                  "de consultant zelfstandig klantgesprekken, presentaties en workshops in het Nederlands verzorgt",
                isPublic: true,
                useInSourcing: true,
                howAssessed:
                  "Een deel van de recruiterscreen wordt in het Nederlands gevoerd met een inhoudelijke werkvraag.",
                neededFor:
                  "Workshops, stuurgroepen en adviesrapportages bij Nederlandse retailklanten.",
                sortOrder: 0,
              },
              {
                language: "Engels",
                importance: "MUST_HAVE",
                speaking: "B2",
                writing: "B2",
                reading: "C1",
                businessReason:
                  "documentatie en internationale samenwerking binnen CGI in het Engels verlopen",
                isPublic: true,
                useInSourcing: true,
                howAssessed: "Blijkt uit cv en internationale werkervaring.",
                neededFor: "Interne documentatie en samenwerking met CGI-collega's in Europa.",
                sortOrder: 1,
              },
            ],
          },
          certificates: {
            create: [
              {
                name: "Azure Data Engineer Associate (DP-203)",
                importance: "PREFERENCE",
                alternativeAllowed: true,
                alternatives: "Databricks Certified Data Engineer, Google Professional Data Engineer",
                isPublic: true,
                verification: "Certificaat opvragen of controleren via Credly-profiel.",
                sortOrder: 0,
              },
              {
                name: "Scrum Master of Product Owner certificering",
                importance: "PREFERENCE",
                alternativeAllowed: true,
                alternatives: "SAFe, PRINCE2 Agile",
                isPublic: false,
                verification: "Bespreken in de recruiterscreen.",
                sortOrder: 1,
              },
            ],
          },
          mustHaves: {
            create: [
              {
                description:
                  "Minimaal zes jaar ervaring in data- en analyticsprojecten, waarvan minimaal twee jaar in een klantgerichte advies- of consultancyrol.",
                whyNecessary:
                  "De consultant staat vanaf dag één zelfstandig bij de klant en moet zonder begeleiding een programma kunnen leiden.",
                howVerified:
                  "Recruiterscreen: doorvragen op twee concrete klanttrajecten, rol en resultaat.",
                isPublic: true,
                sortOrder: 0,
                alternativeEvidenceAllowed: true,
                exceptionApprover: "Sanne Vermeer (DCS Data & AI)",
              },
              {
                description:
                  "Aantoonbare retailervaring: heeft gewerkt aan retailprocessen zoals forecasting, assortiment, pricing, supply chain of omnichannel klantdata.",
                whyNecessary:
                  "De klant verwacht dat de consultant het retaildomein kent en niet eerst moet inlezen.",
                howVerified:
                  "Recruiterscreen: welke retailorganisaties en welk type vraagstuk, met concreet voorbeeld.",
                isPublic: true,
                sortOrder: 1,
                alternativeEvidenceAllowed: true,
                exceptionApprover: "Sanne Vermeer (DCS Data & AI)",
              },
              {
                description:
                  "Nederlands op C1-niveau, zodat je zelfstandig klantgesprekken, presentaties en workshops in het Nederlands verzorgt.",
                whyNecessary:
                  "Stuurgroepen en workshops bij beide klanten worden in het Nederlands gevoerd.",
                howVerified:
                  "Een deel van de recruiterscreen wordt in het Nederlands gevoerd.",
                isPublic: true,
                sortOrder: 2,
                alternativeEvidenceAllowed: false,
                exceptionApprover: "Sanne Vermeer (DCS Data & AI)",
              },
              {
                description:
                  "Ervaring met het ontwerpen en realiseren van een moderne datastack in de cloud, bijvoorbeeld op Azure, Databricks of een vergelijkbaar platform.",
                whyNecessary:
                  "Beide programma's starten met de inrichting van het datafundament.",
                howVerified:
                  "Recruiterscreen: welke componenten heeft de kandidaat zelf ontworpen en in productie gebracht.",
                isPublic: true,
                sortOrder: 3,
                alternativeEvidenceAllowed: true,
                exceptionApprover: "Sanne Vermeer (DCS Data & AI)",
              },
              {
                description:
                  "Beschikbaar om gemiddeld drie dagen per week op klantlocaties in Amsterdam, Utrecht en Rotterdam te werken.",
                whyNecessary:
                  "Beide klanten verwachten fysieke aanwezigheid tijdens de opstartfase van het programma.",
                howVerified:
                  "Recruiterscreen: expliciet bespreken bij praktische aansluiting.",
                isPublic: true,
                sortOrder: 4,
                alternativeEvidenceAllowed: false,
                exceptionApprover: "Sanne Vermeer (DCS Data & AI)",
              },
            ],
          },
          preferences: {
            create: [
              {
                description:
                  "Ervaring met het toepassen van generatieve AI in een retailcontext, bijvoorbeeld bij assortiments- of klantinteractievraagstukken.",
                whyDesired:
                  "Beide klanten hebben expliciet gevraagd naar een AI-roadmap; ervaring hiermee versnelt de start.",
                isPublic: true,
                useAsSourcingHint: true,
                sortOrder: 0,
              },
              {
                description:
                  "Ervaring met het begeleiden of coachen van junior consultants of data engineers.",
                whyDesired:
                  "Het team groeit; wij willen dat senioren kennis overdragen.",
                isPublic: true,
                useAsSourcingHint: true,
                sortOrder: 1,
              },
              {
                description:
                  "Ervaring met internationale retailprogramma's of meerdere landenorganisaties.",
                whyDesired:
                  "Een van de klanten heeft vestigingen in België en Duitsland.",
                isPublic: true,
                useAsSourcingHint: true,
                sortOrder: 2,
              },
            ],
          },
          blockers: {
            create: [
              {
                description:
                  "Kandidaat heeft visumsponsoring nodig terwijl dat voor deze vacature niet beschikbaar is.",
                kind: "HARD_BLOCKER",
                reason:
                  "Er is voor deze vacature geen sponsorshipbudget en geen doorlooptijd voor een IND-traject vóór de programmastart.",
                exceptionPossible: false,
                exceptionDecider: "VP Retail & Consumer Services",
                internalOnly: true,
                discussInStage: "Recruiterscreen",
                recruiterNote:
                  "Bespreek dit vroeg en vriendelijk. Leg uit dat het per vacature verschilt en vraag of de kandidaat op de hoogte wil blijven van andere rollen.",
                sortOrder: 0,
              },
              {
                description:
                  "Kandidaat kan of wil niet gemiddeld drie dagen per week op klantlocatie werken.",
                kind: "HARD_BLOCKER",
                reason:
                  "Beide klanten hebben fysieke aanwezigheid tijdens de opstartfase als voorwaarde gesteld.",
                exceptionPossible: true,
                exceptionDecider: "Sanne Vermeer (DCS Data & AI)",
                internalOnly: true,
                discussInStage: "Recruiterscreen",
                recruiterNote:
                  "Vraag door op wat wél kan. Bij twee dagen: leg voor aan de hiring manager voordat je afrondt.",
                sortOrder: 1,
              },
              {
                description:
                  "Salarisverwachting ligt boven de interne maximumrange.",
                kind: "REVIEW_POINT",
                reason:
                  "Er is ruimte tot het maximum van de range; daarboven is afstemming nodig.",
                exceptionPossible: true,
                exceptionDecider: "Sanne Vermeer (DCS Data & AI) in overleg met VP",
                internalOnly: true,
                discussInStage: "Recruiterscreen",
                recruiterNote:
                  "Toets de verwachting vroeg. Bij een klein verschil: doorzetten en later bespreken. Bij meer dan tien procent: vooraf afstemmen.",
                sortOrder: 2,
              },
              {
                description:
                  "Kandidaat heeft alleen ervaring buiten retail, zonder aantoonbare retailcontext.",
                kind: "REVIEW_POINT",
                reason:
                  "Aangrenzende sectoren zijn mogelijk wanneer de overige must-haves sterk zijn.",
                exceptionPossible: true,
                exceptionDecider: "Sanne Vermeer (DCS Data & AI)",
                internalOnly: true,
                discussInStage: "Recruiterscreen of hiring-managerinterview",
                recruiterNote:
                  "Leg dit profieltype voor aan de hiring manager voordat je een screen inplant.",
                sortOrder: 3,
              },
            ],
          },
        },
      },
      expectations: {
        create: [
          {
            title: "Twee retail-dataprogramma's inhoudelijk leiden",
            outcome:
              "een werkend datafundament en een geaccepteerde AI-roadmap bij twee retailklanten",
            activities:
              "voert intake- en ontwerpsessies, stelt de architectuur en roadmap op, bewaakt de inhoudelijke kwaliteit van het team en rapporteert aan de stuurgroep",
            stakeholder:
              "de directie en data-organisatie van twee Nederlandse retailers",
            timeframe: "eerste negen maanden",
            responsibilityLevel:
              "Inhoudelijk eindverantwoordelijk voor het traject; escaleert commerciële vraagstukken naar de DCS",
            successCriteria:
              "Beide klanten hebben na negen maanden een geaccepteerde roadmap en minimaal één datacase in productie.",
            isPublic: true,
            sortOrder: 0,
          },
          {
            title: "De CGI-retailpropositie voor Data & AI versterken",
            outcome:
              "een herbruikbare aanpak en twee concrete referentiecases voor retail-AI",
            activities:
              "documenteert aanpak en bouwstenen, verzorgt kennissessies binnen het team en draagt bij aan proposities en klantpresentaties",
            stakeholder: "het Data & AI Retail-team en de commerciële organisatie van CGI",
            timeframe: "doorlopend, eerste resultaat binnen zes maanden",
            responsibilityLevel: "Eigenaar van de inhoudelijke bouwstenen",
            successCriteria:
              "Er is een herbruikbare aanpak beschikbaar die minimaal in twee nieuwe klantgesprekken is gebruikt.",
            isPublic: true,
            sortOrder: 1,
          },
          {
            title: "Junior collega's inhoudelijk begeleiden",
            outcome:
              "twee junior consultants die zelfstandig een deelproduct bij de klant kunnen opleveren",
            activities:
              "geeft vakinhoudelijke begeleiding, reviewt werk en voert voortgangsgesprekken samen met de leidinggevende",
            stakeholder: "het eigen CGI-team",
            timeframe: "vanaf het tweede kwartaal",
            responsibilityLevel:
              "Vakinhoudelijke begeleiding; geen formele leidinggevende verantwoordelijkheid",
            successCriteria:
              "Twee juniors leveren binnen een jaar zelfstandig een deelproduct op bij de klant.",
            isPublic: true,
            sortOrder: 2,
          },
        ],
      },
      channels: {
        create: [
          {
            channel: "CGI_WEBSITE",
            inUse: true,
            targetPersona: "Directe en aangrenzende match",
            purpose: "Basisvindbaarheid en conversie van eigen traffic",
            startDate: inDays(-14),
            evaluationDate: inDays(14),
            owner: "Tom Hendriks",
            keyMessage:
              "Meerjarig retail-dataprogramma met inhoudelijke eindverantwoordelijkheid.",
            weeklyActivity: "Inbound sollicitaties binnen twee werkdagen beoordelen",
            stopAdjustScaleRule:
              "Minder dan drie relevante inbound sollicitaties na vier weken: vacaturetekst en titel herzien.",
            sortOrder: 0,
          },
          {
            channel: "LINKEDIN_JOB",
            inUse: true,
            targetPersona: "Aangrenzende match",
            purpose: "Bereik binnen de passief zoekende doelgroep",
            startDate: inDays(-14),
            evaluationDate: inDays(14),
            owner: "Tom Hendriks",
            budget: "Gesponsorde slot, standaardbudget",
            keyMessage: "Retail én AI, met directe toegang tot de klantdirectie.",
            weeklyActivity: "Advertentieprestaties monitoren en titel A/B-testen",
            stopAdjustScaleRule:
              "Doorklikratio onder het teamgemiddelde na twee weken: titel en eerste alinea aanpassen.",
            sortOrder: 1,
          },
          {
            channel: "LINKEDIN_RECRUITER",
            inUse: true,
            targetPersona: "Directe match",
            purpose: "Gerichte outbound op de directe match bij targetbedrijven",
            startDate: inDays(-14),
            evaluationDate: inDays(7),
            owner: "Tom Hendriks",
            keyMessage:
              "Programma-eigenaarschap in plaats van losse analyses; roadmap samen met de klant.",
            weeklyActivity: "40 profielen beoordelen, 15 outreaches, 15 follow-ups",
            stopAdjustScaleRule:
              "Responsratio onder 20% na 30 outreaches: openingsregel herschrijven. Boven 35%: volume opschalen.",
            sortOrder: 2,
          },
          {
            channel: "REFERRAL",
            inUse: true,
            targetPersona: "Directe match",
            purpose: "Warme instroom via het CGI-netwerk",
            startDate: inDays(-7),
            evaluationDate: inDays(21),
            owner: "Sanne Vermeer",
            keyMessage: "Wij zoeken collega's voor twee nieuwe retailprogramma's.",
            weeklyActivity: "Twee gerichte referralverzoeken binnen het team",
            stopAdjustScaleRule:
              "Geen aandragingen na drie weken: referralvraag opnieuw en concreter uitzetten.",
            sortOrder: 3,
          },
          {
            channel: "AGENCY",
            inUse: false,
            targetPersona: "Directe match",
            purpose: "Achtervang wanneer outbound onvoldoende oplevert",
            owner: "Tom Hendriks",
            extraInstructions:
              "Pas inschakelen na het eerste herkalibratiemoment en na goedkeuring van de DCS.",
            stopAdjustScaleRule: "Geen bruikbaar profiel binnen twee weken: briefing herzien of stoppen.",
            sortOrder: 4,
          },
        ],
      },
      targetCompanies: {
        create: [
          {
            companyName: "Ahold Delhaize",
            businessUnit: "Data & Analytics / Digital",
            desiredTitles: "Senior Data Consultant, Analytics Lead, Data Product Owner",
            alternativeTitles: "Data Scientist, Data Engineer",
            includeAlumni: true,
            priority: "HIGH",
            outreachAllowed: true,
            accountConflict: false,
            extraInstruction:
              "Grote interne data-organisatie; zoek profielen die van binnenuit naar advies willen.",
            sortOrder: 0,
          },
          {
            companyName: "Jumbo",
            businessUnit: "Data & Insights",
            desiredTitles: "Senior Data Consultant, Analytics Translator",
            includeAlumni: true,
            priority: "HIGH",
            outreachAllowed: true,
            accountConflict: false,
            sortOrder: 1,
          },
          {
            companyName: "Coolblue",
            businessUnit: "Data & Technology",
            desiredTitles: "Senior Data Engineer, Analytics Lead",
            includeAlumni: true,
            priority: "MEDIUM",
            outreachAllowed: true,
            accountConflict: false,
            sortOrder: 2,
          },
          {
            companyName: "Accenture",
            businessUnit: "Retail / Data & AI",
            desiredTitles: "Senior Consultant Data & AI, Manager Analytics",
            includeAlumni: false,
            priority: "HIGH",
            outreachAllowed: true,
            accountConflict: false,
            extraInstruction: "Concurrent; kandidaten kennen het consultancyritme al.",
            sortOrder: 3,
          },
          {
            companyName: "Capgemini",
            businessUnit: "Insights & Data — Retail",
            desiredTitles: "Senior Data Consultant, Data Architect",
            includeAlumni: false,
            priority: "MEDIUM",
            outreachAllowed: true,
            accountConflict: false,
            sortOrder: 4,
          },
          {
            companyName: "Action",
            businessUnit: "Data & Analytics",
            desiredTitles: "Analytics Manager, Senior Data Analyst",
            includeAlumni: true,
            priority: "MEDIUM",
            outreachAllowed: false,
            accountConflict: true,
            conflictNote:
              "Actieve CGI-klant met een lopende afspraak over niet-benaderen van medewerkers.",
            extraInstruction: "Niet benaderen. Alumni mogen wel, na check bij de accountmanager.",
            sortOrder: 5,
          },
        ],
      },
      jobTitles: {
        create: [
          { title: "Senior Data & AI Consultant", kind: "PRIMARY", sortOrder: 0 },
          { title: "Senior Data Consultant", kind: "PRIMARY", sortOrder: 1 },
          { title: "Analytics Consultant", kind: "PRIMARY", sortOrder: 2 },
          { title: "Analytics Translator", kind: "ALTERNATIVE", sortOrder: 3 },
          { title: "Data Product Owner", kind: "ALTERNATIVE", sortOrder: 4 },
          { title: "Solution Architect Data", kind: "ALTERNATIVE", sortOrder: 5 },
          { title: "Data Scientist", kind: "PREVIOUS", sortOrder: 6 },
          { title: "Data Engineer", kind: "PREVIOUS", sortOrder: 7 },
        ],
      },
      linkedInInput: {
        create: {
          primaryTitles:
            "Senior Data Consultant, Data & AI Consultant, Analytics Consultant, Lead Data Scientist",
          alternativeTitles:
            "Analytics Translator, Data Product Owner, Business Intelligence Consultant, Solution Architect Data",
          requiredSkills:
            "Data architecture, Azure, Databricks, Python, SQL, Stakeholder management",
          desiredSkills:
            "Generative AI, dbt, Demand forecasting, Pricing analytics, MLOps",
          sectors: "Retail, E-commerce, FMCG, Consultancy",
          targetCompanies:
            "Ahold Delhaize, Jumbo, Coolblue, Accenture, Capgemini, Deloitte, Xebia",
          regions: "Amsterdam, Utrecht, Rotterdam, Noord-Holland, Zuid-Holland",
          languages: "Nederlands C1, Engels B2",
          certificates: "DP-203, Databricks Certified Data Engineer",
          excludeKeywords: "recruiter, sales, student, intern, stagiair, freelance",
          searchBreadth: "BALANCED",
          desiredCandidateCount: 45,
          outreachLanguage: "NL",
          sender: "Tom Hendriks",
          mentionSalaryInFirstMessage: false,
        },
      },
      interviewStages: {
        create: [
          {
            name: "Recruiterscreen",
            owner: "Tom Hendriks",
            durationMinutes: 30,
            goal: "Praktische aansluiting, relevante ervaring, motivatie en Nederlands in de werkcontext.",
            sortOrder: 0,
          },
          {
            name: "Hiring-managerinterview",
            owner: "Sanne Vermeer",
            durationMinutes: 60,
            goal: "Inhoudelijke diepgang op retail- en datavraagstukken; toetsen van de functieverwachtingen.",
            sortOrder: 1,
          },
          {
            name: "Verdiepend gesprek of case",
            owner: "Lead Consultant Data & AI",
            durationMinutes: 90,
            goal: "Casebespreking: aanpak van een retail-datavraagstuk en adviesvaardigheid.",
            sortOrder: 2,
          },
          {
            name: "Arbeidsvoorwaardengesprek",
            owner: "Tom Hendriks",
            durationMinutes: 45,
            goal: "Aanbod, voorwaarden en startdatum.",
            sortOrder: 3,
          },
        ],
      },
      weeklyActivities: {
        create: [
          { activity: "Profielen beoordelen (LinkedIn Recruiter)", targetPerWeek: 40, owner: "Tom Hendriks", sortOrder: 0 },
          { activity: "Persoonlijke outreaches versturen", targetPerWeek: 15, owner: "Tom Hendriks", sortOrder: 1 },
          { activity: "Follow-ups versturen", targetPerWeek: 15, owner: "Tom Hendriks", sortOrder: 2 },
          { activity: "Recruiterscreens uitvoeren", targetPerWeek: 3, owner: "Tom Hendriks", sortOrder: 3 },
          { activity: "Referralacties uitzetten", targetPerWeek: 2, owner: "Sanne Vermeer", sortOrder: 4 },
          { activity: "Targetbedrijven onderzoeken", targetPerWeek: 2, owner: "Tom Hendriks", sortOrder: 5 },
        ],
      },
      decisions: {
        create: [
          {
            topic: "Retailervaring als harde eis handhaven?",
            context:
              "Van de eerste 30 outreaches heeft ongeveer een derde geen aantoonbare retailcontext, terwijl de overige must-haves wel geraakt worden.",
            status: "OPEN",
            weekLabel: isoWeek(0),
          },
          {
            topic: "Aantal dagen op klantlocatie",
            context:
              "Twee kandidaten haakten af op drie dagen per week op locatie. Is twee dagen tijdens de opstartfase bespreekbaar?",
            status: "OPEN",
            weekLabel: isoWeek(0),
          },
          {
            topic: "Vacaturetitel aangescherpt",
            context:
              "Titel gewijzigd van 'Data Consultant Retail' naar 'Senior Data & AI Consultant Retail' om het seniority-niveau duidelijker te maken.",
            decision:
              "Titel aangepast; LinkedIn-advertentie opnieuw gepubliceerd met de nieuwe titel.",
            decidedBy: "Sanne Vermeer",
            decidedAt: inDays(-9),
            status: "DECIDED",
            weekLabel: isoWeek(-1),
          },
        ],
      },
      actionItems: {
        create: [
          {
            action:
              "Boolean van de gerichte search uitbreiden met 'Analytics Translator' en opnieuw 40 profielen beoordelen",
            owner: "Tom Hendriks",
            deadline: inDays(4),
            expectedResult: "Minimaal 8 nieuwe relevante profielen",
            status: "OPEN",
            weekLabel: isoWeek(0),
          },
          {
            action:
              "Feedback geven op de drie kandidaten die vorige week zijn doorgezet naar het hiring-managerinterview",
            owner: "Sanne Vermeer",
            deadline: inDays(-2),
            expectedResult: "Go of no-go per kandidaat",
            status: "OPEN",
            weekLabel: isoWeek(-1),
          },
          {
            action: "Referralvraag opnieuw uitzetten in de Data & AI-teamsessie",
            owner: "Sanne Vermeer",
            deadline: inDays(6),
            expectedResult: "Minimaal twee aandragingen",
            status: "OPEN",
            weekLabel: isoWeek(0),
          },
          {
            action: "LinkedIn-advertentie herpubliceren met de aangescherpte titel",
            owner: "Tom Hendriks",
            deadline: inDays(-8),
            expectedResult: "Advertentie live met nieuwe titel",
            status: "DONE",
            completedAt: inDays(-8),
            weekLabel: isoWeek(-1),
          },
        ],
      },
      rejections: {
        create: [
          { reason: "SPONSORSHIP_NEEDED", stage: "Recruiterscreen", count: 4, weekLabel: isoWeek(-1) },
          { reason: "INSUFFICIENT_RELEVANT_EXPERIENCE", stage: "Recruiterreview", count: 7, weekLabel: isoWeek(-1) },
          { reason: "LOCATION_TRAVEL_MISMATCH", stage: "Recruiterscreen", count: 2, weekLabel: isoWeek(-1) },
          { reason: "SALARY_EXPECTATION", stage: "Recruiterscreen", count: 2, weekLabel: isoWeek(-1) },
          { reason: "INSUFFICIENT_DUTCH", stage: "Recruiterscreen", count: 3, weekLabel: isoWeek(-2) },
          { reason: "CANDIDATE_WITHDREW", stage: "Hiring-managerinterview", count: 1, weekLabel: isoWeek(-1) },
        ],
      },
    },
  });

  // Funneldoelen: terugrekenen vanaf 2 hires.
  const targets = backCalculateFunnel(2, DEFAULT_SETTINGS.defaultConversions, 30);
  const stageOrder = Object.keys(targets);
  await prisma.funnelTarget.createMany({
    data: stageOrder.map((stage, i) => ({
      vacancyId: vacancy.id,
      stage,
      target: targets[stage as keyof typeof targets],
      sortOrder: i,
    })),
  });

  // Funnelresultaten voor de afgelopen drie weken (handmatig geregistreerd).
  const actuals: { week: string; data: Record<string, number> }[] = [
    {
      week: isoWeek(-2),
      data: {
        INBOUND_APPLICATIONS: 6,
        RECRUITER_REVIEWED: 6,
        RECRUITER_QUALIFIED: 1,
        OUTBOUND_PROFILES_REVIEWED: 38,
        OUTBOUND_APPROACHED: 14,
        RESPONSES: 5,
        POSITIVE_RESPONSES: 2,
        RECRUITER_SCREENS: 2,
        HM_INTERVIEWS: 0,
      },
    },
    {
      week: isoWeek(-1),
      data: {
        INBOUND_APPLICATIONS: 9,
        RECRUITER_REVIEWED: 9,
        RECRUITER_QUALIFIED: 2,
        OUTBOUND_PROFILES_REVIEWED: 42,
        OUTBOUND_APPROACHED: 16,
        RESPONSES: 6,
        POSITIVE_RESPONSES: 3,
        RECRUITER_SCREENS: 3,
        HM_INTERVIEWS: 2,
        DEEP_DIVE_OR_CASE: 1,
      },
    },
    {
      week: isoWeek(0),
      data: {
        INBOUND_APPLICATIONS: 4,
        RECRUITER_REVIEWED: 4,
        RECRUITER_QUALIFIED: 1,
        OUTBOUND_PROFILES_REVIEWED: 22,
        OUTBOUND_APPROACHED: 9,
        RESPONSES: 3,
        POSITIVE_RESPONSES: 2,
        RECRUITER_SCREENS: 2,
        HM_INTERVIEWS: 1,
        FINAL_CANDIDATES: 1,
      },
    },
  ];
  for (const a of actuals) {
    await prisma.funnelActual.createMany({
      data: Object.entries(a.data).map(([stage, count]) => ({
        vacancyId: vacancy.id,
        stage,
        weekLabel: a.week,
        count,
      })),
    });
  }

  // Weekly updates
  await prisma.weeklyUpdate.createMany({
    data: [
      {
        vacancyId: vacancy.id,
        weekLabel: isoWeek(-1),
        authorId: recruiterTom.id,
        resultsLastWeek:
          "16 outreaches verstuurd, 6 reacties, 3 positieve reacties, 3 recruiterscreens gedaan en 2 kandidaten doorgezet naar de hiring manager.",
        currentPipeline:
          "2 kandidaten bij de hiring manager, 1 in het verdiepende gesprek, 3 nieuwe screens ingeplant.",
        sourcingActivities:
          "Gerichte search op Ahold Delhaize, Jumbo en Accenture. Boolean aangescherpt op 'Databricks'. Referralvraag uitgezet in de teamsessie.",
        keyRejectionReasons:
          "Sponsorship nodig (4), onvoldoende relevante ervaring (7), locatie en reizen (2), salarisverwachting (2).",
        biggestBottleneck:
          "Feedback van de hiring manager op doorgezette kandidaten blijft achter; twee kandidaten wachten al vijf dagen.",
        decisionNeeded:
          "Handhaven we retailervaring als harde eis? Ongeveer een derde van de relevante pool valt daarop af.",
        nextWeekActions:
          "Boolean uitbreiden met 'Analytics Translator', referralvraag herhalen, feedback ophalen bij de hiring manager.",
        owner: "Tom Hendriks",
        deadline: inDays(5),
        oldestCandidateNoActionDays: 5,
        submittedAt: inDays(-3),
      },
      {
        vacancyId: vacancy.id,
        weekLabel: isoWeek(-2),
        authorId: recruiterTom.id,
        resultsLastWeek:
          "14 outreaches, 5 reacties, 2 positieve reacties, 2 recruiterscreens.",
        currentPipeline: "2 kandidaten in de recruiterscreen-fase.",
        sourcingActivities:
          "Brede search uitgevoerd om het marktbeeld te valideren; 38 profielen beoordeeld.",
        keyRejectionReasons: "Onvoldoende Nederlands (3).",
        biggestBottleneck:
          "Titel 'Data Consultant Retail' trok te veel mediorprofielen aan.",
        decisionNeeded: "Titel aanscherpen naar Senior?",
        nextWeekActions: "Titel aanpassen en advertentie herpubliceren.",
        owner: "Tom Hendriks",
        submittedAt: inDays(-10),
      },
    ],
  });

  // Goedkeuringen
  await prisma.approval.createMany({
    data: [
      {
        vacancyId: vacancy.id,
        scope: "CONTENT_AND_PROFILE",
        status: "APPROVED",
        approverId: dcsData.id,
        comment: "Kandidaatprofiel en functieverwachtingen akkoord.",
        decidedAt: inDays(-16),
      },
      {
        vacancyId: vacancy.id,
        scope: "VACANCY_TEXT",
        status: "APPROVED",
        approverId: recruiterTom.id,
        comment: "Tekst gecontroleerd; must-haves en voorkeuren staan gescheiden.",
        decidedAt: inDays(-15),
      },
      {
        vacancyId: vacancy.id,
        scope: "RECRUITMENT_STRATEGY",
        status: "APPROVED",
        approverId: recruiterTom.id,
        decidedAt: inDays(-15),
      },
      { vacancyId: vacancy.id, scope: "LINKEDIN_STRATEGY", status: "PENDING" },
    ],
  });

  // Tekstblokken: standaardblokken vooraf ingevuld, AI-blokken nog leeg
  // (zodat je in de demo zelf per blok kunt genereren).
  for (const spec of BLOCK_SPECS) {
    const std = spec.standardBlockId
      ? blockByFunctionalId.get(spec.standardBlockId)
      : undefined;
    const isStandardOnly = spec.defaultSource === "STANDARD";
    await prisma.vacancyTextBlock.create({
      data: {
        vacancyId: vacancy.id,
        blockKey: spec.key,
        language: "NL",
        sortOrder: spec.order,
        include: !spec.optional || spec.key === "AI_FUTUREPROOF",
        source: spec.defaultSource,
        standardBlockId: std?.id ?? null,
        status: isStandardOnly && std ? "APPROVED" : "MISSING",
        content: isStandardOnly && std ? std.contentNl : null,
        locked: isStandardOnly && std ? true : false,
        length: "NORMAL",
        tone: "BUSINESS",
        sourceFieldIds: JSON.stringify(spec.sourceFields),
        warnings: JSON.stringify([]),
        approvedById: isStandardOnly && std ? admin.id : null,
        approvedAt: isStandardOnly && std ? inDays(-20) : null,
        generatedAt: isStandardOnly && std ? inDays(-20) : null,
      },
    });
  }

  await prisma.changeLog.createMany({
    data: [
      {
        vacancyId: vacancy.id,
        actorId: dcsData.id,
        actorName: dcsData.name,
        entity: "Vacancy",
        entityId: vacancy.id,
        action: "CREATE",
        summary: "Vacature aangemaakt en vacaturebehoefte ingevuld.",
        createdAt: inDays(-21),
      },
      {
        vacancyId: vacancy.id,
        actorId: dcsData.id,
        actorName: dcsData.name,
        entity: "Priority",
        action: "UPDATE",
        summary: "Prioriteit vastgesteld op P2 — Hoog.",
        createdAt: inDays(-21),
      },
      {
        vacancyId: vacancy.id,
        actorId: recruiterTom.id,
        actorName: recruiterTom.name,
        entity: "Vacancy",
        action: "STATUS",
        summary: "Status gewijzigd naar Actief.",
        createdAt: inDays(-14),
      },
      {
        vacancyId: vacancy.id,
        actorId: dcsData.id,
        actorName: dcsData.name,
        entity: "Vacancy",
        action: "UPDATE",
        summary:
          "Publieke functietitel gewijzigd naar 'Senior Data & AI Consultant Retail'.",
        createdAt: inDays(-9),
      },
    ],
  });

  // -------------------------------------------------------------------------
  // Extra vacatures voor dashboard, prioriteiten en health
  // -------------------------------------------------------------------------
  console.log("Seed: aanvullende vacatures…");

  const p1 = await prisma.vacancy.create({
    data: {
      internalId: "CGI-RCS-2026-021",
      publicTitle: "Lead Solution Architect Omnichannel Commerce",
      internalRole: "Lead Consultant — Solution Architect",
      businessUnit: "Commerce & Supply Chain",
      dcsId: dcsCommerce.id,
      hiringManagerId: dcsCommerce.id,
      recruiterId: recruiterLaura.id,
      status: "ACTIVE",
      need: {
        create: {
          hires: 1,
          seniority: "LEAD",
          newOrReplace: "REPLACEMENT",
          desiredStartDate: inDays(28),
          latestStartDate: inDays(56),
          salaryMin: 7200,
          salaryMax: 9000,
          contractType: "PERMANENT",
          hoursPerWeek: 40,
          location: "Rotterdam",
          workModel: "HYBRID",
          onsiteDays: 3,
          travelRequired: true,
          travelNotes: "Klantlocaties in Rotterdam en Antwerpen.",
          whyNeeded:
            "Vertrekkende architect op een lopend klantprogramma met een contractueel vastgelegde deliverydatum.",
          impactIfUnfilled:
            "Zonder architect valt de programmabesluitvorming stil; er staat een contractuele milestone in Q4 op het spel.",
          headcountApproved: true,
          budgetApproved: true,
        },
      },
      priority: {
        create: {
          level: "P1_CRITICAL",
          reason:
            "Direct gekoppeld aan een klantcommitment met een contractuele milestone; vertraging raakt omzet en klantcontinuïteit.",
          setById: dcsCommerce.id,
          setByName: dcsCommerce.name,
          reviewDate: inDays(7),
          vpApproved: true,
          vpApprovedById: vp.id,
          vpApprovedAt: inDays(-11),
          businessDeadline: inDays(35),
          revenueCritical: true,
        },
      },
      candidateProfile: {
        create: {
          sponsorshipAvailable: false,
          workRightRequiredAtStart: true,
          mustBeBasedInNL: true,
          desiredRegion: "Zuid-Holland",
          onsitePresenceRequired:
            "Beschikbaar om gemiddeld drie dagen per week op klantlocatie in Rotterdam te werken.",
          onsiteDays: 3,
          minYearsExperience: 10,
          desiredSectors: "Non-food retail, E-commerce, Wholesale",
          retailExperienceRequired: true,
          retailExperienceType: "Omnichannel commerce en ordermanagement.",
          consultancyExperienceRequired: true,
          desiredCurrentTitles: "Solution Architect, Lead Architect, Enterprise Architect",
          alternativeTitles: "Technical Lead Commerce, Principal Consultant Commerce",
          experiencePublic: true,
          languages: {
            create: [
              {
                language: "Nederlands",
                importance: "MUST_HAVE",
                speaking: "C1",
                writing: "B2",
                reading: "C1",
                businessReason:
                  "de architect stuurgroepen en architectuurboards bij de klant in het Nederlands voorzit",
                isPublic: true,
                neededFor: "Stuurgroepen en architectuurboards.",
                sortOrder: 0,
              },
            ],
          },
          mustHaves: {
            create: [
              {
                description:
                  "Minimaal tien jaar ervaring als architect in commerce- of ordermanagementplatformen.",
                whyNecessary: "De rol vraagt directe geloofwaardigheid bij de klantarchitectuurboard.",
                howVerified: "Recruiterscreen en architectuurcase.",
                isPublic: true,
                sortOrder: 0,
              },
              {
                description:
                  "Ervaring met het opstellen en verdedigen van een architectuurbesluit bij een stuurgroep.",
                whyNecessary: "De architect is de inhoudelijke gesprekspartner van de klantdirectie.",
                howVerified: "Casebespreking in het verdiepende gesprek.",
                isPublic: true,
                sortOrder: 1,
              },
              {
                description: "Nederlands op C1-niveau voor stuurgroepen en architectuurboards.",
                whyNecessary: "Alle governance-overleggen bij deze klant zijn in het Nederlands.",
                howVerified: "Deel van de recruiterscreen in het Nederlands.",
                isPublic: true,
                sortOrder: 2,
              },
            ],
          },
        },
      },
      weeklyActivities: {
        create: [
          { activity: "Profielen beoordelen (LinkedIn Recruiter)", targetPerWeek: 60, owner: "Laura Peters", sortOrder: 0 },
          { activity: "Persoonlijke outreaches versturen", targetPerWeek: 25, owner: "Laura Peters", sortOrder: 1 },
          { activity: "Recruiterscreens uitvoeren", targetPerWeek: 4, owner: "Laura Peters", sortOrder: 2 },
          { activity: "Midweekse pulse met hiring manager", targetPerWeek: 1, owner: "Laura Peters", sortOrder: 3 },
        ],
      },
      actionItems: {
        create: [
          {
            action: "Bureau met commerce-specialisatie briefen als achtervang",
            owner: "Laura Peters",
            deadline: inDays(-4),
            expectedResult: "Briefing verstuurd en eerste profielen ontvangen",
            status: "OPEN",
            weekLabel: isoWeek(-1),
          },
          {
            action: "Salarisrange herijken tegen marktdata voor Lead Architect",
            owner: "Joost Bakker",
            deadline: inDays(-1),
            expectedResult: "Advies over range",
            status: "OPEN",
            weekLabel: isoWeek(-1),
          },
          {
            action: "Escalatie voorbereiden voor de VP over locatie-eis",
            owner: "Laura Peters",
            deadline: inDays(-6),
            expectedResult: "Notitie met opties",
            status: "OPEN",
            weekLabel: isoWeek(-2),
          },
        ],
      },
      decisions: {
        create: [
          {
            topic: "Bureau inschakelen voor deze P1-vacature?",
            context:
              "Outbound levert na drie weken slechts één relevante kandidaat op. De startdatum is over vier weken.",
            status: "OPEN",
            weekLabel: isoWeek(0),
          },
        ],
      },
      approvals: {
        create: [
          {
            scope: "PRIORITY_P1",
            status: "APPROVED",
            approverId: vp.id,
            comment: "P1 goedgekeurd op basis van de contractuele milestone.",
            decidedAt: inDays(-11),
          },
        ],
      },
    },
  });

  const p1Targets = backCalculateFunnel(1, DEFAULT_SETTINGS.defaultConversions, 20);
  await prisma.funnelTarget.createMany({
    data: Object.entries(p1Targets).map(([stage, target], i) => ({
      vacancyId: p1.id,
      stage,
      target,
      sortOrder: i,
    })),
  });
  await prisma.funnelActual.createMany({
    data: [
      { vacancyId: p1.id, stage: "OUTBOUND_PROFILES_REVIEWED", weekLabel: isoWeek(-1), count: 35 },
      { vacancyId: p1.id, stage: "OUTBOUND_APPROACHED", weekLabel: isoWeek(-1), count: 12 },
      { vacancyId: p1.id, stage: "RESPONSES", weekLabel: isoWeek(-1), count: 3 },
      { vacancyId: p1.id, stage: "POSITIVE_RESPONSES", weekLabel: isoWeek(-1), count: 1 },
      { vacancyId: p1.id, stage: "RECRUITER_SCREENS", weekLabel: isoWeek(-1), count: 1 },
      { vacancyId: p1.id, stage: "INBOUND_APPLICATIONS", weekLabel: isoWeek(-1), count: 2 },
      { vacancyId: p1.id, stage: "RECRUITER_REVIEWED", weekLabel: isoWeek(-1), count: 2 },
    ],
  });
  await prisma.weeklyUpdate.create({
    data: {
      vacancyId: p1.id,
      weekLabel: isoWeek(-2),
      authorId: recruiterLaura.id,
      resultsLastWeek: "12 outreaches, 3 reacties, 1 recruiterscreen.",
      currentPipeline: "1 kandidaat in de recruiterscreen-fase.",
      sourcingActivities: "Gerichte search op architecten binnen commerce-platformen.",
      biggestBottleneck:
        "De pool architecten met zowel retail- als Nederlandstalige governance-ervaring is zeer klein.",
      decisionNeeded: "Bureau inschakelen of locatie-eis versoepelen?",
      nextWeekActions: "Bureau briefen, salarisrange herijken.",
      owner: "Laura Peters",
      submittedAt: inDays(-12),
    },
  });
  for (const spec of BLOCK_SPECS) {
    const std = spec.standardBlockId ? blockByFunctionalId.get(spec.standardBlockId) : undefined;
    await prisma.vacancyTextBlock.create({
      data: {
        vacancyId: p1.id,
        blockKey: spec.key,
        language: "NL",
        sortOrder: spec.order,
        include: !spec.optional,
        source: spec.defaultSource,
        standardBlockId: std?.id ?? null,
        status: spec.defaultSource === "STANDARD" && std ? "APPROVED" : "MISSING",
        content: spec.defaultSource === "STANDARD" && std ? std.contentNl : null,
        locked: spec.defaultSource === "STANDARD" && !!std,
        sourceFieldIds: JSON.stringify(spec.sourceFields),
        warnings: JSON.stringify([]),
      },
    });
  }

  const p4 = await prisma.vacancy.create({
    data: {
      internalId: "CGI-RCS-2026-030",
      publicTitle: "Managed Services Engineer Retail Platforms",
      internalRole: "Consultant — Managed Services Engineer",
      businessUnit: "Managed Services Retail",
      dcsId: dcsManaged.id,
      hiringManagerId: dcsManaged.id,
      status: "CONCEPT",
      need: {
        create: {
          hires: 3,
          seniority: "MEDIOR",
          newOrReplace: "NEW",
          desiredStartDate: inDays(180),
          salaryMin: 4200,
          salaryMax: 5400,
          contractType: "PERMANENT",
          hoursPerWeek: 40,
          location: "Eindhoven",
          workModel: "HYBRID",
          onsiteDays: 2,
          travelRequired: false,
          whyNeeded:
            "Verwachte groei van het Managed Services-portfolio in 2027; we willen nu al een pipeline opbouwen.",
          impactIfUnfilled:
            "Zonder pipeline moeten we bij nieuwe contracten terugvallen op externe inhuur.",
          headcountApproved: false,
          budgetApproved: false,
        },
      },
      priority: {
        create: {
          level: "P4_PIPELINE",
          reason:
            "Toekomstige personeelsbehoefte. Headcount nog niet goedgekeurd; we starten met talent mapping.",
          setById: dcsManaged.id,
          setByName: dcsManaged.name,
          reviewDate: inDays(45),
          revenueCritical: false,
        },
      },
      candidateProfile: {
        create: {
          sponsorshipAvailable: true,
          sponsorshipNotes:
            "Voor deze pipelinevacature is sponsorship in principe mogelijk; per hire vaststellen.",
          workRightRequiredAtStart: false,
          mustBeBasedInNL: true,
          desiredRegion: "Noord-Brabant",
          minYearsExperience: 3,
          desiredSectors: "Retail, Logistiek",
          retailExperienceRequired: false,
          consultancyExperienceRequired: false,
          desiredCurrentTitles: "Support Engineer, Application Engineer, DevOps Engineer",
          experiencePublic: true,
          languages: {
            create: [
              {
                language: "Nederlands",
                importance: "PREFERENCE",
                speaking: "B2",
                reading: "B2",
                businessReason: "een deel van het klantcontact in het Nederlands verloopt",
                isPublic: true,
                sortOrder: 0,
              },
              {
                language: "Engels",
                importance: "MUST_HAVE",
                speaking: "B2",
                writing: "B2",
                reading: "B2",
                businessReason: "het team internationaal samenwerkt en in het Engels documenteert",
                isPublic: true,
                sortOrder: 1,
              },
            ],
          },
          mustHaves: {
            create: [
              {
                description:
                  "Minimaal drie jaar ervaring in het beheer of de doorontwikkeling van bedrijfskritische applicaties.",
                whyNecessary: "De rol werkt met productieomgevingen en SLA-afspraken.",
                howVerified: "Recruiterscreen.",
                isPublic: true,
                sortOrder: 0,
              },
              {
                description: "Ervaring met incident- en changemanagement in een SLA-omgeving.",
                whyNecessary: "Kern van de Managed Services-dienstverlening.",
                howVerified: "Recruiterscreen.",
                isPublic: true,
                sortOrder: 1,
              },
            ],
          },
        },
      },
    },
  });
  for (const spec of BLOCK_SPECS) {
    const std = spec.standardBlockId ? blockByFunctionalId.get(spec.standardBlockId) : undefined;
    await prisma.vacancyTextBlock.create({
      data: {
        vacancyId: p4.id,
        blockKey: spec.key,
        language: "NL",
        sortOrder: spec.order,
        include: !spec.optional,
        source: spec.defaultSource,
        standardBlockId: std?.id ?? null,
        status: spec.defaultSource === "STANDARD" && std ? "APPROVED" : "MISSING",
        content: spec.defaultSource === "STANDARD" && std ? std.contentNl : null,
        locked: spec.defaultSource === "STANDARD" && !!std,
        sourceFieldIds: JSON.stringify(spec.sourceFields),
        warnings: JSON.stringify([]),
      },
    });
  }

  console.log("Seed klaar.");
  console.log(`  Vacatures: 3 (voorbeeldvacature: ${vacancy.internalId})`);
  console.log(`  Gebruikers: ${users.length}`);
  console.log(`  Standaardtekstblokken: ${createdBlocks.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

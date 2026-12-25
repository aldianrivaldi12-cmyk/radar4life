/* Official free help and discounts. Link-only: we point to the official page, never copy its rules, and earn nothing from these links.
   Source list: Muse research job 15 (5 Dec 2026), links to gov.uk / nhs.uk / mygov.scot and national bodies. */
export type Right = { title: string; url: string; blurb: string; kind: "free" | "discount" };
export const RIGHTS: { group: string; items: Right[] }[] = [
  { group: "Food and family", items: [
    { title: "Healthy Start", url: "https://www.gov.uk/healthy-start", blurb: "Help to buy basic foods for pregnant women and families with children under 4 on certain benefits.", kind: "free" },
    { title: "Free school meals (England)", url: "https://www.gov.uk/apply-free-school-meals", blurb: "Free meals at school for children whose families get certain benefits.", kind: "free" },
    { title: "Free school meals in Scotland, Primary 1 to 5", url: "https://www.mygov.scot/primary-school-meals", blurb: "Free school lunches for pupils in the early primary years in Scotland.", kind: "free" },
    { title: "Free childcare if you work", url: "https://www.gov.uk/free-childcare-if-working", blurb: "Government-funded childcare hours in England for eligible working parents.", kind: "free" },
    { title: "30 hours free childcare", url: "https://www.gov.uk/30-hours-free-childcare", blurb: "For eligible working parents of 3 and 4-year-olds in England.", kind: "free" },
    { title: "Tax-Free Childcare", url: "https://www.gov.uk/tax-free-childcare", blurb: "The government tops up what you pay into an account for childcare.", kind: "discount" },
    { title: "School uniform costs and grants", url: "https://www.gov.uk/school-uniform", blurb: "What schools can charge for uniform and where to look for financial help.", kind: "free" },
    { title: "Free school transport", url: "https://www.gov.uk/free-school-transport", blurb: "Free travel to school for some children in England.", kind: "free" },
    { title: "Free period products in schools (England)", url: "https://www.gov.uk/government/publications/period-products-in-schools-and-colleges/period-product-scheme-for-schools-and-colleges-in-england", blurb: "Free period products for pupils at schools and colleges in England.", kind: "free" },
  ] },
  { group: "Money and bills", items: [
    { title: "Free debt advice", url: "https://www.gov.uk/debt-advice", blurb: "The government's list of services that help with debt for free, by phone and online.", kind: "free" },
    { title: "Extra help with rent", url: "https://www.gov.uk/housing-benefit/other-help-with-housing-costs", blurb: "Your council may help when Housing Benefit or Universal Credit does not cover the rent.", kind: "free" },
    { title: "Warm Home Discount", url: "https://www.gov.uk/the-warm-home-discount-scheme", blurb: "Help with electricity bills for eligible households.", kind: "discount" },
    { title: "Council Tax Reduction", url: "https://www.gov.uk/apply-council-tax-reduction", blurb: "A reduction in council tax for people on a low income.", kind: "discount" },
    { title: "Pension Credit", url: "https://www.gov.uk/pension-credit", blurb: "Extra money for pensioners on a low income.", kind: "free" },
    { title: "Winter Fuel Payment", url: "https://www.gov.uk/winter-fuel-payment", blurb: "Help with heating costs for older people.", kind: "free" },
    { title: "Cold Weather Payment", url: "https://www.gov.uk/cold-weather-payment", blurb: "A payment during very cold weather for people on certain benefits.", kind: "free" },
    { title: "Help to Save", url: "https://www.gov.uk/get-help-savings-low-income", blurb: "A savings account with a government bonus for people on certain benefits.", kind: "discount" },
    { title: "Social tariffs for broadband (Ofcom)", url: "https://www.ofcom.org.uk/phones-and-broadband/saving-money/social-tariffs", blurb: "Cheaper broadband and phone deals for people on certain benefits.", kind: "discount" },
    { title: "Benefits calculators", url: "https://www.gov.uk/benefits-calculators", blurb: "Check which benefits you may be able to claim.", kind: "free" },
    { title: "MoneyHelper", url: "https://www.moneyhelper.org.uk/en", blurb: "Free, impartial money guidance backed by the government.", kind: "free" },
    { title: "Free TV licence for over-75s on Pension Credit", url: "https://www.tvlicensing.co.uk/types-and-costs/discounts-concessions", blurb: "TV licence concessions: check who qualifies.", kind: "free" },
  ] },
  { group: "Health", items: [
    { title: "Free NHS prescriptions", url: "https://www.nhs.uk/nhs-services/prescriptions/check-if-you-can-get-free-prescriptions/", blurb: "Check if you can get your prescriptions for free.", kind: "free" },
    { title: "Free NHS eye tests", url: "https://www.nhs.uk/nhs-services/opticians/free-nhs-eye-tests-and-optical-vouchers/", blurb: "Who can get a free NHS eye test and optical vouchers.", kind: "free" },
    { title: "Free NHS dental treatment in England", url: "https://www.nhs.uk/nhs-services/dentists/who-can-get-free-nhs-dental-treatment/", blurb: "Who is entitled to free NHS dental treatment.", kind: "free" },
    { title: "NHS Low Income Scheme", url: "https://www.nhsbsa.nhs.uk/nhs-low-income-scheme", blurb: "Help with NHS costs if you are on a low income.", kind: "discount" },
    { title: "NHS flu vaccine", url: "https://www.nhs.uk/vaccinations/flu-vaccine/", blurb: "Free for eligible groups.", kind: "free" },
    { title: "NHS stop smoking services", url: "https://www.nhs.uk/live-well/quit-smoking/nhs-stop-smoking-services-help-you-quit/", blurb: "Free support to quit smoking.", kind: "free" },
    { title: "NHS App", url: "https://www.nhs.uk/nhs-app/", blurb: "Free app for NHS services such as repeat prescriptions.", kind: "free" },
    { title: "Blue Badge", url: "https://www.gov.uk/apply-blue-badge", blurb: "A parking permit for people with disabilities.", kind: "discount" },
  ] },
  { group: "Learning", items: [
    { title: "Free Courses for Jobs", url: "https://www.gov.uk/guidance/free-courses-for-jobs", blurb: "Free Level 3 qualifications in England for eligible adults.", kind: "free" },
    { title: "Find a course (National Careers Service)", url: "https://nationalcareers.service.gov.uk/find-a-course", blurb: "Search courses and training, including funded ones.", kind: "free" },
    { title: "OpenLearn free courses", url: "https://www.open.edu/openlearn/free-courses/full-catalogue", blurb: "Free short courses from the Open University.", kind: "free" },
    { title: "BorrowBox", url: "https://www.borrowbox.com/", blurb: "Free eBooks and audiobooks through your local library card.", kind: "free" },
  ] },
  { group: "Travel and culture", items: [
    { title: "Free bus pass for older people (England)", url: "https://www.gov.uk/apply-for-elderly-person-bus-pass", blurb: "Free off-peak bus travel for older people.", kind: "free" },
    { title: "Railcards (16-25, Senior, Two Together)", url: "https://www.railcard.co.uk/", blurb: "A paid card that gives a third off most rail fares.", kind: "discount" },
    { title: "Disabled Persons Railcard", url: "https://www.disabledpersons-railcard.co.uk/", blurb: "A paid card that gives a third off most rail fares.", kind: "discount" },
    { title: "British Museum", url: "https://www.britishmuseum.org/visit", blurb: "Free entry to the permanent collection; special exhibitions may charge.", kind: "free" },
    { title: "National Gallery", url: "https://www.nationalgallery.org.uk/visiting", blurb: "Free entry to the collection; special exhibitions may charge.", kind: "free" },
    { title: "Tate", url: "https://www.tate.org.uk/visit", blurb: "Free entry to the collection displays; special exhibitions may charge.", kind: "free" },
  ] },
];

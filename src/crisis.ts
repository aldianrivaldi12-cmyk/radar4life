/* Emergency help near you. Link-only: every URL below was opened on 12 Dec 2026 and the page title checked.
   We never copy a scheme's rules or phone numbers, we only point to the official page. Earns us nothing.
   London council hardship help is run by each borough, so London has no single council link. */
export type Link = { label: string; url: string };
export type CityHelp = { city: string; links: Link[] };

export const NATIONAL: Link[] = [
  { label: "Find a food bank (Trussell)", url: "https://www.trussell.org.uk/find-foodbank" },
  { label: "Independent food aid groups (IFAN)", url: "https://www.foodaidnetwork.org.uk/our-members" },
  { label: "Warm Welcome spaces near you", url: "https://www.warmwelcome.uk/find-a-space" },
];

export const CRISIS: CityHelp[] = [
  { city: "Brighton and Hove", links: [
    { label: "Citizens Advice Brighton and Hove", url: "https://www.citizensadvice.org.uk/local/brighton-hove" },
    { label: "Crisis payment (council)", url: "https://www.brighton-hove.gov.uk/benefits-and-financial-advice/help-and-support/get-emergency-help-food-energy-bills-and-other-essentials" },
    { label: "Warm welcome directory (council)", url: "https://www.brighton-hove.gov.uk/cost-living-support/directories/warm-welcome-directory-indoor-activities-and-places-go" },
  ] },
  { city: "Birmingham", links: [
    { label: "Citizens Advice Birmingham", url: "https://www.citizensadvice.org.uk/about-us/contact-us/local-citizens-advice/0014K000009ESXCQA4/" },
    { label: "Crisis and Resilience Fund (council)", url: "https://www.birmingham.gov.uk/info/50274/cost_of_living_support/2497/crisis_and_resilience_fund_2026_to_2027/2" },
    { label: "Warm Welcome Spaces (council)", url: "https://www.birmingham.gov.uk/info/50274/cost_of_living_support/2637/birmingham_warm_welcome_spaces" },
  ] },
  { city: "Bristol", links: [
    { label: "Citizens Advice Bristol", url: "https://www.citizensadvice.org.uk/about-us/contact-us/local-citizens-advice/0014K000009EMMbQAO/" },
    { label: "Apply for a crisis payment (council)", url: "https://www.bristol.gov.uk/residents/benefits-and-financial-help/crisis-payment-scheme/apply-for-a-crisis-payment" },
    { label: "Find a welcoming space (council)", url: "https://www.bristol.gov.uk/residents/people-and-communities/welcoming-spaces/find-a-welcoming-space" },
  ] },
  { city: "Cardiff", links: [
    { label: "Citizens Advice Cardiff and Vale", url: "https://cacv.org.uk/contact/" },
    { label: "Discretionary Assistance Fund (council page)", url: "https://cardiff.gov.uk/DAF" },
    { label: "Warm spaces and food support (council)", url: "https://www.cardiff.gov.uk/warmspaces" },
    { label: "Cardiff Foodbank: get emergency food", url: "https://cardiff.foodbank.org.uk/emergency-food" },
  ] },
  { city: "Glasgow", links: [
    { label: "Citizens Advice Glasgow Central", url: "https://glasgow-central.cas.org.uk/get-advice" },
    { label: "Scottish Welfare Fund (council)", url: "https://www.glasgow.gov.uk/swf" },
    { label: "Welcome Places (Glasgow Life)", url: "https://www.glasgowlife.org.uk/event/1/welcome-places" },
  ] },
  { city: "Leeds", links: [
    { label: "Leeds Citizens Advice and Law Centre", url: "https://www.citizensadvice.org.uk/about-us/contact-us/local-citizens-advice/0014K000009EMKBQA4/" },
    { label: "Crisis and Resilience Fund (council)", url: "https://www.leeds.gov.uk/benefits/crisis-and-resilience-fund" },
    { label: "Welcome Spaces (council)", url: "https://www.leeds.gov.uk/campaign/welcome-spaces" },
  ] },
  { city: "Liverpool", links: [
    { label: "Citizens Advice Liverpool", url: "https://www.citizensadvice.org.uk/about-us/contact-us/local-citizens-advice/0014K000009EMNuQAO/" },
    { label: "Crisis and Resilience Fund (council)", url: "https://liverpool.gov.uk/benefits/help-in-a-crisis/crisis-and-resilience-fund/" },
  ] },
  { city: "London", links: [
    { label: "Find your London Citizens Advice", url: "https://londoncitizensadvice.org.uk/advice" },
  ] },
  { city: "Manchester", links: [
    { label: "Citizens Advice Manchester", url: "https://www.citizensadvice.org.uk/about-us/contact-us/local-citizens-advice/0014K000009EMJLQA4/" },
    { label: "Council support in financial difficulty", url: "https://www.manchester.gov.uk/benefits-and-support/council-support-if-youre-in-financial-difficulty" },
  ] },
  { city: "Sheffield", links: [
    { label: "Citizens Advice Sheffield", url: "https://citizensadvicesheffield.org.uk/how-to-contact-us/" },
    { label: "Crisis Payment (council)", url: "https://www.sheffield.gov.uk/cost-of-living/apply-household-support-fund" },
    { label: "Welcome Places (council)", url: "https://www.sheffield.gov.uk/cost-of-living/welcome-places" },
  ] },
];

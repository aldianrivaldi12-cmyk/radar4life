import type { Candidate } from "./collector";

/*
  Curated online offers: checked by hand against the brand's own page (Muse research, job 15, verified 3 Dec 2026).
  Link-only: we show the offer and send people to the brand's official page. No affiliate links, no tracking.
  Honesty rules: an offer disappears 14 days after its last check, or on its own end date if that is earlier, so a stale
  code never stays on the radar. "Checked ... ago" shows the real check date, not the sync date.
  To refresh: re-verify a row, then update its `checked` date.
*/
type Row = {
  title: string; brand: string; kind: "free" | "coupons" | "deals" | "clearance"; category: Candidate["category"];
  label: string; url: string; until?: string; checked: string; website?: string; days?: number;
};

const ROWS: Row[] = [
  { title: "Free blind samples (up to 10)", brand: "Swift Direct Blinds", kind: "free", category: "home", label: "Free samples", url: "https://www.swiftdirectblinds.co.uk/samples/", checked: "2026-12-03" },
  { title: "Free blind samples (up to 10)", brand: "Blinds 2go", kind: "free", category: "home", label: "Free samples", url: "https://www.blinds-2go.co.uk/samples", checked: "2026-12-03" },
  { title: "Free fabric samples (up to 8)", brand: "Hillarys", kind: "free", category: "home", label: "Free samples", url: "https://www.hillarys.co.uk/how-to-order-samples/", checked: "2026-12-03" },
  { title: "Free flooring samples (up to 6)", brand: "Amtico", kind: "free", category: "home", label: "Free samples", url: "https://www.amtico.com/samples/", checked: "2026-12-03" },
  { title: "Free fabric swatches (6)", brand: "Loaf", kind: "free", category: "home", label: "Free swatches", url: "https://loaf.com/swatches", checked: "2026-12-03" },
  { title: "Free sample pack and 50p voucher (1 per 6 months)", brand: "TENA", kind: "free", category: "shopping", label: "Free sample", url: "https://www.tena.co.uk/men/products/full-terms", checked: "2026-12-03" },
  { title: "Free Felix Gravy Time 40g sample (first 120,000)", brand: "Felix (Purina)", kind: "free", category: "shopping", label: "Free sample", url: "https://www.purina.co.uk/brands/felix/gravy-time-sampling-terms", until: "2026-12-31", checked: "2026-12-03" },
  { title: "Free Adventuros training treats 40g sample (first 39,500)", brand: "Adventuros (Purina)", kind: "free", category: "shopping", label: "Free sample", url: "https://www.purina.co.uk/brands/adventuros/training-treat-sampling-terms", until: "2026-12-31", checked: "2026-12-03" },
  { title: "20% off first order, max £100 (code FIRSTORDER)", brand: "BannerBuzz", kind: "coupons", category: "shopping", label: "20% off", url: "https://www.bannerbuzz.co.uk/welcome-offer", checked: "2026-12-03" },
  { title: "15% off welcome offer (code WELCOME15)", brand: "Rangers Shop (Castore)", kind: "coupons", category: "fashion", label: "15% off", url: "https://shop.rangers.co.uk/pages/15-off-welcome-offer-terms-and-conditions", checked: "2026-12-03" },
  { title: "10% off for students, max £5 per order (code STUDENT10)", brand: "Deliveroo", kind: "coupons", category: "food", label: "10% off", url: "https://a.storyblok.com/f/62776/x/6482857f05/student-faqs-_-terms-all-markets.pdf", until: "2027-08-31", checked: "2026-12-03" },
  { title: "20% off Bills for students, automatic", brand: "Deliveroo", kind: "deals", category: "food", label: "20% off", url: "https://a.storyblok.com/f/62776/x/6482857f05/student-faqs-_-terms-all-markets.pdf", until: "2027-08-31", checked: "2026-12-03" },
  { title: "£20 off first online shop over £60 (code new20)", brand: "Morrisons", kind: "coupons", category: "supermarket", label: "£20 off", url: "https://morrisons.com/terms/new20", until: "2027-01-24", checked: "2026-12-03" },
  { title: "Surprise Bag of food that would be thrown away, often £2.99", brand: "Too Good To Go", kind: "deals", category: "food", label: "From about £2.99", url: "https://www.toogoodtogo.com/en-gb", website: "https://www.toogoodtogo.com/en-gb", checked: "2026-12-03" },
  { title: "Free food from shops and neighbours, via the app", brand: "Olio", kind: "free", category: "food", label: "Free via app", url: "https://olioapp.com/", website: "https://olioapp.com/", checked: "2026-12-03" },
  { title: "Up to 75% off near-expiry food", brand: "Gander", kind: "deals", category: "food", label: "Up to 75% off", url: "https://gander.co/", website: "https://gander.co/", checked: "2026-12-03" },
  { title: "Free items from your local group", brand: "Freegle", kind: "free", category: "community", label: "Free items", url: "https://www.ilovefreegle.org/", website: "https://www.ilovefreegle.org/", checked: "2026-12-03" },
  // Retailer offers: prices and stock change fast, so they expire 7 days after their last check (checked 5 Dec 2026 on each retailer's own offers page).
  { title: "Mix & Match any 3 for £6 cleaning", brand: "Asda", kind: "deals", category: "supermarket", label: "3 for £6", url: "https://groceries.asda.com/offers", checked: "2026-12-05", days: 7 },
  { title: "Buy 6 or more wine, save 25%", brand: "Asda", kind: "deals", category: "supermarket", label: "25% off wine", url: "https://groceries.asda.com/offers", checked: "2026-12-05", days: 7 },
  { title: "DOMYOS folding treadmill, £200 off", brand: "Decathlon", kind: "deals", category: "shopping", label: "£499.99, was £699.99", url: "https://decathlon.co.uk/deals", checked: "2026-12-05", days: 7 },
  { title: "Football Flick 8ft x 4ft goal, 50% off", brand: "Decathlon", kind: "deals", category: "shopping", label: "£29.99, was £59.99", url: "https://decathlon.co.uk/deals", checked: "2026-12-05", days: 7 },
  { title: "Birkenstock Blair clog, save 40%", brand: "Schuh", kind: "deals", category: "fashion", label: "£89.99, was £150", url: "https://www.schuh.co.uk/sale/", checked: "2026-12-05", days: 7 },
  { title: "UGG Classic Micro boots, save 31%", brand: "Schuh", kind: "deals", category: "fashion", label: "£74.99, was £110", url: "https://www.schuh.co.uk/sale/", checked: "2026-12-05", days: 7 },
  { title: "Clearance: up to 91% off RRP", brand: "TK Maxx", kind: "clearance", category: "fashion", label: "Up to 91% off", url: "https://www.tkmaxx.com/uk/en/clearance/view-all-clearance/c/05010001", checked: "2026-12-05", days: 7 },
  { title: "Adidas Superstar Crib trainers, save 77%", brand: "TK Maxx", kind: "clearance", category: "fashion", label: "£6.50, was £14.99", url: "https://www.tkmaxx.com/uk/en/clearance/view-all-clearance/c/05010001", checked: "2026-12-05", days: 7 },
  { title: "Vinyl multibuy: 3 for £66", brand: "HMV", kind: "deals", category: "entertainment", label: "3 for £66", url: "https://hmv.com/store/hmv-offers", checked: "2026-12-05", days: 7 },
  { title: "CD multibuy: 2 for £22", brand: "HMV", kind: "deals", category: "entertainment", label: "2 for £22", url: "https://hmv.com/store/hmv-offers", checked: "2026-12-05", days: 7 },
  { title: "Meal Deal Plus: 4 items for £5.59, in store", brand: "McDonald's", kind: "deals", category: "food", label: "£5.59", url: "https://www.mcdonalds.com/gb/en-gb.html", checked: "2026-12-05", days: 7 },
  { title: "Snack Wrap £1.99 on the Saver Menu, in store", brand: "McDonald's", kind: "deals", category: "food", label: "£1.99", url: "https://www.mcdonalds.com/gb/en-gb.html", checked: "2026-12-05", days: 7 },
  { title: "£10 voucher with a qualifying purchase, off your next £50+ order", brand: "Currys", kind: "deals", category: "tech", label: "£10 voucher", url: "https://www.currys.co.uk/deals", until: "2026-12-22", checked: "2026-12-05", days: 7 },
  { title: "Lenovo IdeaPad Slim 3 laptop £499, save £180", brand: "Currys", kind: "deals", category: "tech", label: "£499, save £180", url: "https://www.currys.co.uk/epic-deals", checked: "2026-12-05", days: 7 },
  { title: "15% off any indoor furniture", brand: "B&M", kind: "deals", category: "home", label: "15% off", url: "https://www.bmstores.co.uk/offers", checked: "2026-12-05", days: 7 },
  { title: "2 for £20 on selected Christmas toys", brand: "B&M", kind: "deals", category: "family", label: "2 for £20", url: "https://www.bmstores.co.uk/offers", checked: "2026-12-05", days: 7 },
  { title: "3 for 2 mix and match deals", brand: "Boots", kind: "deals", category: "beauty", label: "3 for 2", url: "https://www.boots.com/offers", checked: "2026-12-05", days: 7 },
  { title: "Offer code GIFTWELL", brand: "Boots", kind: "coupons", category: "beauty", label: "Code GIFTWELL", url: "https://www.boots.com/offers", checked: "2026-12-05", days: 7 },
  { title: "Iceland Turkey Breast Joint 800g half price", brand: "Iceland", kind: "deals", category: "supermarket", label: "£6.50, was £13", url: "https://www.iceland.co.uk/offers", checked: "2026-12-05", days: 7 },
  { title: "BILLY bookcase £25 (was £35), in store", brand: "IKEA", kind: "deals", category: "home", label: "£25, was £35", url: "https://www.ikea.com/gb/en/offers/", until: "2026-12-20", checked: "2026-12-05", days: 7 },
  { title: "£20 voucher with a real Christmas tree", brand: "IKEA", kind: "deals", category: "home", label: "£20 voucher", url: "https://www.ikea.com/gb/en/offers/", checked: "2026-12-05", days: 7 },
  { title: "30% off selected Superdry", brand: "M&S", kind: "deals", category: "fashion", label: "30% off", url: "https://www.marksandspencer.com/c/offers", checked: "2026-12-05", days: 7 },
  { title: "2 for £30 on selected Regatta fleeces", brand: "M&S", kind: "deals", category: "fashion", label: "2 for £30", url: "https://www.marksandspencer.com/c/offers", checked: "2026-12-05", days: 7 },
  { title: "Up to 60% off clothing sale", brand: "New Look", kind: "clearance", category: "fashion", label: "Up to 60% off", url: "https://www.newlook.com/uk/sale", checked: "2026-12-05", days: 7 },
  { title: "2 for £30 knitwear", brand: "New Look", kind: "deals", category: "fashion", label: "2 for £30", url: "https://www.newlook.com/uk/sale", checked: "2026-12-05", days: 7 },
  { title: "Up to 20% off paperbacks", brand: "Waterstones", kind: "deals", category: "shopping", label: "Up to 20% off", url: "https://www.waterstones.com/offers", checked: "2026-12-05", days: 7 },
  // Bills, travel, tickets and freebies (Muse sweep, read on each official page 5 Dec 2026). Prices and codes expire 7 days after the check; stable entitlements and free books after 14.
  { title: "Warm Home Discount: £150 off electricity", brand: "GOV.UK", kind: "deals", category: "bills", label: "£150 off", url: "https://www.gov.uk/the-warm-home-discount-scheme", checked: "2026-12-05" },
  { title: "Cold Weather Payment: £25 per cold week", brand: "GOV.UK", kind: "deals", category: "bills", label: "£25 per cold week", url: "https://www.gov.uk/cold-weather-payment", until: "2027-03-31", checked: "2026-12-05" },
  { title: "Winter Fuel Payment: £100 to £300", brand: "GOV.UK", kind: "deals", category: "bills", label: "£100-£300", url: "https://www.gov.uk/winter-fuel-payment", checked: "2026-12-05" },
  { title: "Council Tax Reduction: up to 100% off", brand: "GOV.UK", kind: "deals", category: "bills", label: "Up to 100% off", url: "https://www.gov.uk/apply-council-tax-reduction", checked: "2026-12-05" },
  { title: "Help to Save: 50p bonus per £1 saved", brand: "GOV.UK", kind: "deals", category: "bills", label: "50p per £1 saved", url: "https://www.gov.uk/get-help-savings-low-income", checked: "2026-12-05" },
  { title: "Virgin Media social tariff broadband", brand: "Virgin Media", kind: "deals", category: "bills", label: "From £12.50/month", url: "https://www.virginmedia.com/broadband/low-income-families", checked: "2026-12-10", days: 14 },
  { title: "BT Home Essentials low-cost broadband", brand: "BT", kind: "deals", category: "bills", label: "From £16.50/month", url: "https://www.bt.com/broadband/home-essentials", checked: "2026-12-05", days: 7 },
  { title: "Free TV licence at 75 on Pension Credit", brand: "TV Licensing", kind: "free", category: "bills", label: "Free", url: "https://www.tvlicensing.co.uk/types-and-costs/discounts-concessions", checked: "2026-12-05" },
  { title: "Save a third on train fares with a Railcard", brand: "Railcard", kind: "deals", category: "travel", label: "1/3 off rail fares", url: "https://www.railcard.co.uk/", checked: "2026-12-05" },
  { title: "Save a third on coach fares with a Coachcard", brand: "National Express", kind: "deals", category: "travel", label: "1/3 off coach fares", url: "https://www.nationalexpress.com/en/offers", checked: "2026-12-05" },
  { title: "London to Paris or Amsterdam from £39", brand: "Eurostar", kind: "deals", category: "travel", label: "From £39", url: "https://www.eurostar.com/uk-en", checked: "2026-12-05", days: 7 },
  { title: "10 percent off FlixBus coach trips", brand: "FlixBus", kind: "coupons", category: "travel", label: "FLIX10", url: "https://www.thetrainline.com/bus-companies/flixbus", until: "2026-12-22", checked: "2026-12-05", days: 7 },
  { title: "Unlimited bus and tram rides for £1.85", brand: "TfL", kind: "deals", category: "travel", label: "Unlimited rides in 1 hour", url: "https://tfl.gov.uk/fares/find-fares/bus-and-tram-fares", checked: "2026-12-05", days: 7 },
  { title: "Save a third on rail fares in a group", brand: "National Rail", kind: "deals", category: "travel", label: "1/3 off groups of 3-9", url: "https://www.nationalrail.co.uk/tickets-railcards-and-offers/saving-money/group-travel/", checked: "2026-12-05" },
  { title: "Save 45% booking LNER trains ahead", brand: "LNER", kind: "deals", category: "travel", label: "Save 45% booking ahead", url: "https://www.lner.co.uk/", checked: "2026-12-05", days: 7 },
  { title: "Kids travel for £1 return in Scotland", brand: "ScotRail", kind: "deals", category: "travel", label: "Kids £1 return", url: "https://www.scotrail.co.uk/blog/how-save-your-train-travel-scotland", checked: "2026-12-05", days: 7 },
  { title: "Under-30s tickets for £20 at the Hall", brand: "Royal Albert Hall", kind: "deals", category: "tickets", label: "£20 tickets under 30s", url: "https://www.royalalberthall.com/visit/general-information/under-30s-ticket-offers", checked: "2026-12-05", days: 7 },
  { title: "Two-for-one theme park entry via partner vouchers", brand: "Alton Towers", kind: "deals", category: "tickets", label: "2 for 1 entry", url: "https://www.altontowers.com/tickets-passes/alton-towers-2-for-1/", checked: "2026-12-05", days: 7 },
  { title: "Monday cinema tickets from £4.50", brand: "ODEON", kind: "deals", category: "tickets", label: "From £4.50 Mondays", url: "https://www.odeon.co.uk/memberships/odeon-extras/", checked: "2026-12-05", days: 7 },
  { title: "Quarter off theatre tickets for Blue Light holders", brand: "ATG Tickets", kind: "deals", category: "tickets", label: "25% off Blue Light", url: "https://help.atgtickets.com/hc/en-gb/articles/16130339094674-Do-you-offer-a-Blue-Light-Card-discount", checked: "2026-12-05", days: 7 },
  { title: "Ten percent off carol concert group bookings", brand: "Royal Albert Hall", kind: "deals", category: "tickets", label: "10% off groups of 10+", url: "https://www.royalalberthall.com/tickets/events/2026/carols-at-the-royal-albert-hall", checked: "2026-12-05", days: 7 },
  { title: "Wicked weekday seats save £20 each", brand: "ATG Tickets", kind: "deals", category: "tickets", label: "Save £20 per ticket", url: "https://www.atgtickets.com/offers/latest-deals/", until: "2026-12-14", checked: "2026-12-05", days: 7 },
  { title: "Friday Rush theatre tickets for £10", brand: "National Theatre", kind: "deals", category: "tickets", label: "£10 tickets Fridays 1pm", url: "https://www.nationaltheatre.org.uk/fridayrush", checked: "2026-12-05", days: 7 },
  { title: "Two-for-one entry for English Heritage members", brand: "English Heritage", kind: "deals", category: "tickets", label: "2 for 1 entry", url: "https://www.english-heritage.org.uk/members-area/partner-attractions/midlands/", until: "2027-03-16", checked: "2026-12-05" },
  { title: "Free Gloup sample sachets in 3 flavours", brand: "Gloup", kind: "free", category: "freebies", label: "Free sample pack", url: "https://gloup.shop/samples/", checked: "2026-12-05", days: 7 },
  { title: "Free 2kg puppy food plus 4kg adult food", brand: "Burns", kind: "free", category: "freebies", label: "Free food and £5 delivery", url: "https://burnspet.co.uk/pages/join-our-puppy-club", checked: "2026-12-05", days: 7 },
  { title: "Free public domain audiobooks over 21000 titles", brand: "LibriVox", kind: "free", category: "freebies", label: "Free audiobooks", url: "https://librivox.org/", checked: "2026-12-05" },
  { title: "Nearly 80000 free classic eBooks to keep", brand: "Project Gutenberg", kind: "free", category: "freebies", label: "Free eBooks", url: "https://www.gutenberg.org/", checked: "2026-12-05" },
  { title: "Over 600 free audio stories for kids", brand: "Storynory", kind: "free", category: "freebies", label: "Free audio stories", url: "https://www.storynory.com/", checked: "2026-12-05" },
  { title: "Beautifully typeset free classic eBooks", brand: "Standard Ebooks", kind: "free", category: "freebies", label: "Free eBooks", url: "https://standardebooks.org/", checked: "2026-12-05" },
  { title: "Free audiobooks and eBooks with no sign-up", brand: "Digitalbook", kind: "free", category: "freebies", label: "Free books no sign-up", url: "https://www.digitalbook.io/", checked: "2026-12-05" },
  { title: "Pick up to 6 free fabric swatches", brand: "Sofa.com", kind: "free", category: "freebies", label: "6 free swatches", url: "https://www.sofa.com/gb/free-samples", checked: "2026-12-05" },
  // Student and youth discounts (Muse sweep 7 Dec 2026, read on each brand's own page). Each needs student or age proof; the card says so. Free trials and anything needing a login were left out.
  { title: "20% off selected food and drink for students (not Tuesdays)", brand: "Starbucks", kind: "deals", category: "food", label: "20% off", url: "https://www.starbucks.co.uk/unidays", checked: "2026-12-07" },
  { title: "Tall hot drink £2 or iced £2.50 on Tuesdays for students", brand: "Starbucks", kind: "deals", category: "food", label: "£2 hot, £2.50 iced", url: "https://www.starbucks.co.uk/unidays", checked: "2026-12-07" },
  { title: "Buy one pizza get one free for students", brand: "Domino's", kind: "deals", category: "food", label: "Buy 1 get 1 free", url: "https://www.dominos.co.uk/blog/students/", checked: "2026-12-07" },
  { title: "25% off food Sunday to Thursday for students, dine-in", brand: "Pizza Hut", kind: "deals", category: "food", label: "25% off", url: "https://www.pizzahut.co.uk/restaurants/offers", checked: "2026-12-07" },
  { title: "Popcorn Chicken Snack Bucket with £5 spend for students", brand: "KFC", kind: "deals", category: "food", label: "Bucket with £5 spend", url: "https://help.kfc.co.uk/hc/en-gb/articles/6867135682322-STUDENT-DISCOUNT", checked: "2026-12-07" },
  { title: "20% off food and drink Sunday to Thursday for students", brand: "Wagamama", kind: "deals", category: "food", label: "20% off", url: "https://www.wagamama.com/students", checked: "2026-12-07" },
  { title: "25% off total bill for students, min spend £15", brand: "YO! Sushi", kind: "deals", category: "food", label: "25% off", url: "https://yosushi.com/restaurants/offers/student-discount", checked: "2026-12-07" },
  { title: "20% off food and drink for students", brand: "Shake Shack", kind: "deals", category: "food", label: "20% off", url: "https://www.shakeshack.co.uk/offers/", checked: "2026-12-07" },
  { title: "25% off bill Sunday to Friday for students, dine-in", brand: "PizzaExpress", kind: "deals", category: "food", label: "25% off", url: "https://www.pizzaexpress.com/student", checked: "2026-12-07" },
  { title: "10% off for students", brand: "H&M", kind: "deals", category: "fashion", label: "10% off", url: "https://www2.hm.com/en_gb/unidays.html", checked: "2026-12-07" },
  { title: "10% off for students", brand: "Nike", kind: "deals", category: "fashion", label: "10% off", url: "https://www.nike.com/gb/help/a/student-discount", checked: "2026-12-07" },
  { title: "10% off for students", brand: "River Island", kind: "deals", category: "fashion", label: "10% off", url: "https://www.riverisland.com/promotion-terms-and-conditions", until: "2026-12-31", checked: "2026-12-07" },
  { title: "20% off full price for students", brand: "Footasylum", kind: "deals", category: "fashion", label: "20% off", url: "https://www.footasylum.com/en-us/student-discount-code/", checked: "2026-12-07" },
  { title: "10% off for students (Health & Beautycard)", brand: "Superdrug", kind: "deals", category: "beauty", label: "10% off", url: "https://www.superdrug.com/student-discount", until: "2027-08-31", checked: "2026-12-07" },
  { title: "10% off core products for students", brand: "The Body Shop", kind: "deals", category: "beauty", label: "10% off", url: "https://www.thebodyshop.com/pages/offers/sale-offers", until: "2026-12-31", checked: "2026-12-07" },
  { title: "Education pricing on AppleCare+ for students", brand: "Apple", kind: "deals", category: "tech", label: "Up to 10% off", url: "https://www.apple.com/uk/shop/goto/edu_store", checked: "2026-12-07" },
  { title: "Apple Creator Studio student pricing", brand: "Apple", kind: "deals", category: "tech", label: "£2.99/month", url: "https://creatorstudio.apple.com/en-gb/info/student", checked: "2026-12-07" },
  { title: "Student and Youth Store, ages 16 to 26 or students", brand: "Samsung", kind: "deals", category: "tech", label: "10% to 25% off", url: "https://www.samsung.com/uk/students-offers/", checked: "2026-12-07" },
  { title: "Student discount via Dell Rewards", brand: "Dell", kind: "deals", category: "tech", label: "Up to 10% off", url: "https://www.dell.com/en-gb/shop/member/lp/students", checked: "2026-12-07" },
  { title: "Student and Teacher Store", brand: "HP", kind: "deals", category: "tech", label: "Up to 25% off", url: "https://www.hp.com/uk/students", checked: "2026-12-07" },
  { title: "Student discount with university email", brand: "Logitech", kind: "deals", category: "tech", label: "Up to 35% off", url: "https://www.logitech.com/en-gb/programs/student-program", until: "2027-05-15", checked: "2026-12-07" },
  { title: "Spotify Premium Student, up to 4 years", brand: "Spotify", kind: "deals", category: "entertainment", label: "£5.99/month", url: "https://www.spotify.com/uk/student/", checked: "2026-12-07" },
  { title: "Apple Music Student, up to 4 years", brand: "Apple Music", kind: "deals", category: "entertainment", label: "£5.99/month", url: "https://www.apple.com/uk/apple-music/", checked: "2026-12-07" },
  { title: "Prime Student after the 6-month trial, half the Prime price", brand: "Amazon Prime Student", kind: "deals", category: "entertainment", label: "£4.49/month", url: "https://www.amazon.co.uk/joinstudent", checked: "2026-12-07" },
  { title: "Young person membership, ages 18 to 25", brand: "National Trust", kind: "deals", category: "entertainment", label: "£50.40/year", url: "https://www.nationaltrust.org.uk/support-us/get-involved-with-us-as-a-young-person", checked: "2026-12-07" },
  { title: "U25 ticket Monday to Thursday, free U25 sign-up, ages 16 to 25", brand: "Picturehouse", kind: "deals", category: "tickets", label: "£5.99 U25 ticket", url: "https://picturehouses.com/cinema/8/information", checked: "2026-12-07" },
  { title: "10% off student fares, show student card when travelling", brand: "Megabus", kind: "deals", category: "travel", label: "10% off", url: "https://www.megabus.co.uk/information-for-passengers/student-discount-and-promotions/", checked: "2026-12-07" },
  { title: "Free travel in Scotland under 22 with NEC or Young Scot card", brand: "Megabus", kind: "free", category: "travel", label: "Free under-22 in Scotland", url: "https://www.megabus.co.uk/information-for-passengers/student-discount-and-promotions/", checked: "2026-12-07" },
  { title: "Free journeys within Scotland under 22 with NEC or Young Scot card", brand: "FlixBus", kind: "free", category: "travel", label: "Free under-22 in Scotland", url: "https://www.flixbus.co.uk/ways-to-save", checked: "2026-12-07" },
  { title: "Youth fares, ages 12 to 25, France Belgium Netherlands Germany", brand: "Eurostar", kind: "deals", category: "travel", label: "Up to 20% off", url: "https://www.eurostar.com/rw-en/deals/youth-fare", checked: "2026-12-07" },
  { title: "Student discount on Airtime Plans", brand: "O2", kind: "deals", category: "bills", label: "20% off", url: "https://www.o2.co.uk/students", checked: "2026-12-07" },
  { title: "Student broadband", brand: "EE", kind: "deals", category: "bills", label: "£22.99/month", url: "https://ee.co.uk/broadband/student", checked: "2026-12-07" },
  { title: "Student discount on airtime plans, .ac.uk email", brand: "Three", kind: "deals", category: "bills", label: "20% off", url: "https://www.three.co.uk/offers/student-discount", checked: "2026-12-07" },
  { title: "Student broadband deals, check your postcode", brand: "Virgin Media", kind: "deals", category: "bills", label: "£26.99/month", url: "https://www.virginmedia.com/broadband/student", checked: "2026-12-07" },
  { title: "Student SIM with 60GB data, .ac.uk email", brand: "giffgaff", kind: "deals", category: "bills", label: "£10/month", url: "https://www.giffgaff.com/students", until: "2027-08-04", checked: "2026-12-07" },
  { title: "Student membership, verify via UNiDAYS", brand: "PureGym", kind: "deals", category: "services", label: "Up to 30% off", url: "https://www.puregym.com/students/", checked: "2026-12-07" },
  // General sweep (Muse, 7 Dec 2026). Claude re-read each page on 7 Dec and kept only what the page itself shows; wording narrowed where the page was narrower.
  { title: "Club Pret: 50% off drinks for £5 a month", brand: "Pret A Manger", kind: "deals", category: "food", label: "50% off drinks, £5/month", url: "https://www.pret.co.uk/en-GB/club-pret", until: "2027-01-10", checked: "2026-12-07" },
  { title: "Clubcard Plus: 10% off two shops a month, first month free", brand: "Tesco", kind: "deals", category: "supermarket", label: "10% off 2 shops, 1st mo free", url: "https://www.tesco.com/Clubcard/Clubcard-Plus", checked: "2026-12-07" },
  { title: "Clearance: most items half price or less", brand: "Next", kind: "clearance", category: "fashion", label: "Half price or less", url: "https://www.next.co.uk/clearance", checked: "2026-12-07" },
  { title: "Mens sale up to 70% off", brand: "Sports Direct", kind: "deals", category: "fashion", label: "Up to 70% off mens sale", url: "https://www.sportsdirect.com/sale/mens", checked: "2026-12-07" },
  { title: "Sale up to 50% off", brand: "Dunelm", kind: "deals", category: "home", label: "Up to 50% off sale", url: "https://www.dunelm.com/category/sale/all-sale", checked: "2026-12-07" },
  { title: "Up to 70% off Christmas deals", brand: "eBay UK", kind: "deals", category: "shopping", label: "Up to 70% off in eBay Deals", url: "https://www.ebay.co.uk/deals", checked: "2026-12-07" },
  { title: "10% cashback on selected Canon lenses", brand: "Canon", kind: "deals", category: "tech", label: "10% cashback on Canon lenses", url: "https://www.canon.co.uk/offers/cashback/", until: "2027-01-27", checked: "2026-12-07" },
  { title: "2027 1 Day Pass online from £34, save up to £29", brand: "Alton Towers", kind: "deals", category: "tickets", label: "From £34 online, save £29", url: "https://www.altontowers.com/tickets-passes/special-offers/", checked: "2026-12-07" },
  { title: "Children under 90cm go free", brand: "Alton Towers", kind: "free", category: "tickets", label: "Under 90cm go free", url: "https://www.altontowers.com/tickets-passes/special-offers/", checked: "2026-12-07" },
  { title: "Online Saver day ticket from £32, save up to 50%", brand: "LEGOLAND Windsor", kind: "deals", category: "tickets", label: "Save up to 50%, from £32", url: "https://www.legoland.co.uk/offers/tickets-offers/", checked: "2026-12-07" },
  { title: "Day ticket plus Adventure Golf from £36", brand: "LEGOLAND Windsor", kind: "deals", category: "tickets", label: "Ticket + golf from £36", url: "https://www.legoland.co.uk/offers/tickets-offers/", checked: "2026-12-07" },
  { title: "Children under 90cm go free", brand: "LEGOLAND Windsor", kind: "free", category: "tickets", label: "Under 90cm go free", url: "https://www.legoland.co.uk/offers/tickets-offers/", checked: "2026-12-07" },
  { title: "Over 20% off day tickets booked in advance", brand: "Paultons Park", kind: "deals", category: "tickets", label: "Over 20% off in advance", url: "https://paultonspark.co.uk/blog/paultons-park-discounts-offers-and-vouchers", checked: "2026-12-07" },
  { title: "Kids under 1m go free", brand: "Paultons Park", kind: "free", category: "tickets", label: "Kids under 1m go free", url: "https://paultonspark.co.uk/blog/paultons-park-discounts-offers-and-vouchers", checked: "2026-12-07" },
  { title: "50% off second day tickets", brand: "Paultons Park", kind: "deals", category: "tickets", label: "50% off second day", url: "https://paultonspark.co.uk/blog/paultons-park-discounts-offers-and-vouchers", checked: "2026-12-07" },
  { title: "All You Can Ride eTicket from £30 (price varies by date)", brand: "Blackpool Pleasure Beach", kind: "deals", category: "tickets", label: "From £30", url: "https://www.blackpoolpleasurebeach.com/opening-times-prices/", checked: "2026-12-07" },
  // Muse UK-wide sweep, 10 Dec 2026 (batches 5 and 6)
  { title: "20% off your first order at Space NK", brand: "Space NK", kind: "coupons", category: "beauty", label: "20% off first order (FIRST20)", url: "https://www.spacenk.com/uk/offers", checked: "2026-12-10" },
  { title: "Free Mediheal Collagen Firming Pad when you spend £25 on Mediheal at Space NK", brand: "Space NK", kind: "free", category: "beauty", label: "Free gift with £25 spend", url: "https://www.spacenk.com/uk/offers", checked: "2026-12-10" },
  { title: "20% off Fleur De Force gifting picks (code FLEURCB)", brand: "Cult Beauty", kind: "coupons", category: "beauty", label: "20% off, code FLEURCB", url: "https://www.cultbeauty.co.uk/offers.list", checked: "2026-12-10" },
  { title: "Up to 25% off fragrance", brand: "Sephora UK", kind: "deals", category: "beauty", label: "Up to 25% off", url: "https://www.sephora.co.uk/offers", checked: "2026-12-10" },
  { title: "Up to 60% off gift sets", brand: "Sephora UK", kind: "deals", category: "beauty", label: "Up to 60% off", url: "https://www.sephora.co.uk/offers", checked: "2026-12-10" },
  { title: "15% off plus free delivery on your first order (code DARLING15)", brand: "Charlotte Tilbury", kind: "coupons", category: "beauty", label: "15% off, DARLING15", url: "https://www.charlottetilbury.com/uk/content/charlotte-tilbury-promos", checked: "2026-12-10" },
  { title: "Free ESPA Bestsellers gift worth £60 when you spend £100 on ESPA", brand: "Lookfantastic", kind: "free", category: "beauty", label: "Free £60 gift", url: "https://www.lookfantastic.com/offers.list", checked: "2026-12-10" },
  { title: "50% off any Signature Candle when you spend £60 (code CANDLE)", brand: "Molton Brown", kind: "coupons", category: "beauty", label: "50% off candle, CANDLE", url: "https://www.moltonbrown.co.uk/store/special-offers/catUKSpecialOffers", checked: "2026-12-10" },
  { title: "Free Festive Fragrance Bauble Duo when you spend £75", brand: "Molton Brown", kind: "free", category: "beauty", label: "Free bauble duo, £75+", url: "https://www.moltonbrown.co.uk/store/special-offers/catUKSpecialOffers", checked: "2026-12-10" },
  { title: "Free fragrance sample with every order", brand: "Molton Brown", kind: "free", category: "freebies", label: "Free sample", url: "https://www.moltonbrown.co.uk/store/special-offers/catUKSpecialOffers", checked: "2026-12-10" },
  { title: "3 for 2 mix and match", brand: "Holland & Barrett", kind: "deals", category: "shopping", label: "3 for 2", url: "https://www.hollandandbarrett.com/shop/offers/3-for-2-mix-match/", checked: "2026-12-10" },
  { title: "20% off your first order in the app (code WELCOME20)", brand: "Holland & Barrett", kind: "coupons", category: "shopping", label: "20% off, WELCOME20", url: "https://www.hollandandbarrett.com/shop/offers/", checked: "2026-12-10" },
  { title: "Sale up to 50% off", brand: "Boden", kind: "deals", category: "fashion", label: "Up to 50% off", url: "https://www.boden.co.uk/en-gb/sale", checked: "2026-12-10" },
  { title: "Winter Sale up to 50% off", brand: "AllSaints", kind: "deals", category: "fashion", label: "Up to 50% off", url: "https://www.allsaints.com/women/sale/", checked: "2026-12-10" },
  { title: "Sale up to 50% off", brand: "Whistles", kind: "deals", category: "fashion", label: "Up to 50% off", url: "https://www.whistles.com/sale/", checked: "2026-12-10" },
  { title: "Sale up to 50% off", brand: "Seasalt", kind: "deals", category: "fashion", label: "Up to 50% off", url: "https://www.seasaltcornwall.com/sale/all-sale", checked: "2026-12-10" },
  { title: "Sale up to 50% off", brand: "Oliver Bonas", kind: "deals", category: "fashion", label: "Up to 50% off", url: "https://www.oliverbonas.com/sale", checked: "2026-12-10" },
  { title: "Student discount 15% off full-price items", brand: "COS", kind: "coupons", category: "fashion", label: "15% off for students", url: "https://www.cos.com/en-gb/student-discount", checked: "2026-12-10" },
  { title: "Student discount 20% off selected styles", brand: "Dr Martens", kind: "coupons", category: "fashion", label: "20% off for students", url: "https://www.drmartens.com/uk/en_gb/promo-coupon-codes", until: "2026-12-21", checked: "2026-12-10" },
  { title: "Student discount 20% off full-price styles", brand: "Dune", kind: "coupons", category: "fashion", label: "20% off for students", url: "https://www.dunelondon.com/customer-service/student-discount.html", checked: "2026-12-10" },
  { title: "Student discount 10% off full-price items", brand: "Kurt Geiger", kind: "coupons", category: "fashion", label: "10% off for students", url: "https://help.kurtgeiger.com/hc/en-gb/articles/360018872860-Kurt-Geiger-Discount-Code-Terms-Conditions", checked: "2026-12-10" },
  { title: "Free 5-point car check", brand: "Halfords", kind: "free", category: "services", label: "Free car check", url: "https://www.halfords.com/motoring/advice/which-car-check-is-right-for-me.html", checked: "2026-12-10" },
  { title: "Winter Sale up to 60% off", brand: "Mountain Warehouse", kind: "deals", category: "shopping", label: "Up to 60% off", url: "https://www.mountainwarehouse.com/clearance/", checked: "2026-12-10" },
  { title: "Save 40% on the Casetta Hooded Litter Tray", brand: "Pets at Home", kind: "deals", category: "shopping", label: "Save 40%", url: "https://www.petsathome.com/shop/en/pets/offers", checked: "2026-12-10" },
  { title: "3 for £7.50 fiction books", brand: "The Works", kind: "deals", category: "shopping", label: "3 for £7.50", url: "https://www.theworks.co.uk/c/offers/multibuys/3-for-7-50-fiction-books", checked: "2026-12-10" },
  { title: "15% off Bespoke bathroom installation (spend £3,000+)", brand: "Wickes", kind: "deals", category: "home", label: "15% off fitting", url: "https://www.wickes.co.uk/bathroom/sale", until: "2026-12-22", checked: "2026-12-10" },
  { title: "10% student discount", brand: "Ryman", kind: "coupons", category: "shopping", label: "10% off for students", url: "https://www.ryman.co.uk/student-discount", checked: "2026-12-10" },
  { title: "10% student discount in store (show student ID)", brand: "Robert Dyas", kind: "coupons", category: "home", label: "10% off for students", url: "https://www.robertdyas.co.uk/student-discount", checked: "2026-12-10" },
  { title: "Free gifts worth up to £495 with a mattress", brand: "Emma", kind: "free", category: "home", label: "Free gifts up to £495", url: "https://www.emma-sleep.co.uk/sale/", checked: "2026-12-10" },
  { title: "Up to 50% off bathroom", brand: "Homebase", kind: "deals", category: "home", label: "Up to 50% off", url: "https://www.homebase.co.uk/en-uk/deals/bathrooms-plumbing-deals/c/h2001", checked: "2026-12-10" },
  { title: "Home accessories clearance up to 40% off", brand: "Heal's", kind: "clearance", category: "home", label: "Up to 40% off", url: "https://www.heals.com/collections/home-accessories-clearance", checked: "2026-12-10" },
  { title: "30% off 2 personalised cards (code 2CARD30)", brand: "Card Factory", kind: "coupons", category: "shopping", label: "30% off, 2CARD30", url: "https://www.cardfactory.co.uk/offers-and-inspo/online-offers/", checked: "2026-12-10" },
  { title: "60% off your first box, 25% off the next 10", brand: "HelloFresh", kind: "deals", category: "food", label: "Up to £252 off", url: "https://www.hellofresh.co.uk/plans", checked: "2026-12-10" },
  { title: "60% off your first box plus 20% off two months", brand: "Gousto", kind: "deals", category: "food", label: "60% off 1st box", url: "https://cook.gousto.co.uk/food-box/", checked: "2026-12-10" },
  { title: "£3 trial box with 4 recipe kits", brand: "SimplyCook", kind: "deals", category: "food", label: "£3 trial box", url: "https://www.simplycook.com/landing", checked: "2026-12-10" },
  { title: "50% off your first fruit and veg box", brand: "Oddbox", kind: "deals", category: "food", label: "50% off 1st box", url: "https://www.oddbox.co.uk/rescue-mission-50", checked: "2026-12-10" },
  { title: "40% off when you buy 5 or more cards (code 40OFF5)", brand: "Moonpig", kind: "coupons", category: "shopping", label: "40% off, 40OFF5", url: "https://www.moonpig.com/uk/personalised-cards/all/", until: "2026-12-22", checked: "2026-12-10" },
  { title: "Festive Sale 15% off almost everything", brand: "Papier", kind: "deals", category: "shopping", label: "15% off", url: "https://www.papier.com/promotions/", until: "2026-12-16", checked: "2026-12-10" },
  { title: "50% off sale", brand: "Not On The High Street", kind: "clearance", category: "shopping", label: "Half price", url: "https://www.notonthehighstreet.com/sale/50-off-sale", checked: "2026-12-10" },
  { title: "Up to 28% off coffee subscription plus a free Christmas tin", brand: "Grind", kind: "deals", category: "food", label: "Up to 28% off", url: "https://grind.co.uk/pages/grind-discounts", checked: "2026-12-10" },
  { title: "Kids eat free: 1-24 Dec (ASK Perks app)", brand: "ASK Italian", kind: "free", category: "family", label: "Kids eat free", url: "https://www.askitalian.co.uk/offers/kids-eat-free", until: "2026-12-24", checked: "2026-12-10" },
  { title: "Kids eat free with a full-price adult main (Stripes members)", brand: "TGI Fridays", kind: "free", category: "family", label: "Kids eat free", url: "https://www.tgifridays.co.uk/promotions/kids-eat-free", until: "2027-01-03", checked: "2026-12-10" },
  { title: "Free tacos for groups of 4 or more (Christmas bookings)", brand: "Wahaca", kind: "free", category: "family", label: "Free tacos, groups of 4+", url: "https://www.wahaca.co.uk/wildcard-terms-conditions/", until: "2026-12-24", checked: "2026-12-10" },
  { title: "Kids eat free every day with the app", brand: "Las Iguanas", kind: "free", category: "family", label: "Kids eat free daily", url: "https://www.iguanas.co.uk/kids", checked: "2026-12-10" },
  { title: "Kids eat free every Sunday", brand: "Banana Tree", kind: "free", category: "family", label: "Kids eat free Sundays", url: "https://bananatree.co.uk/kids-eat-free", checked: "2026-12-10" },
  { title: "Kids eat free with Kids Pass (paid membership from £1)", brand: "Zizzi", kind: "free", category: "family", label: "Free kids meal, Kids Pass", url: "https://www.zizzi.co.uk/offers/partners/kids-pass", checked: "2026-12-10" },
  { title: "Kids eat free, 10 and under, with 2 à la carte courses", brand: "Gordon Ramsay Restaurants", kind: "free", category: "family", label: "Kids eat free", url: "https://www.gordonramsayrestaurants.com/terms-and-conditions/", checked: "2026-12-10" },
  { title: "Kids eat free every day (adult spends £15+)", brand: "Turtle Bay", kind: "free", category: "family", label: "Kids eat free daily", url: "https://turtlebay.co.uk/bay-club-terms", checked: "2026-12-10" },
  { title: "Kids eat free with an adult main of £5+", brand: "Morrisons Cafe", kind: "free", category: "family", label: "Kids eat free daily", url: "https://www.morrisons.com/terms/kids-eat-free-t-and-cs", checked: "2026-12-10" },
  { title: "Kids eat free breakfast (up to 2 under-16s per adult Full Breakfast)", brand: "Premier Inn", kind: "free", category: "food", label: "Kids eat free breakfast", url: "https://www.premierinn.com/gb/en/why/food.html", checked: "2026-12-10" },
  { title: "Kids eat for £1, Monday to Friday", brand: "Sizzling Pubs", kind: "deals", category: "food", label: "Kids eat for £1", url: "https://www.sizzlingpubs.co.uk/offers/kids-eat-for-1pound", checked: "2026-12-10" },
  { title: "Kids eat for £1 every Monday", brand: "Hungry Horse", kind: "deals", category: "food", label: "Kids eat for £1", url: "https://www.hungryhorse.co.uk/deals/family-meal-deal", checked: "2026-12-10" },
  { title: "Kids meals from 95p", brand: "IKEA Restaurant", kind: "deals", category: "family", label: "Kids from 95p", url: "https://www.ikea.com/gb/en/food/", checked: "2026-12-10" },
  { title: "Teen pizza and drink £12 (19 and under)", brand: "PizzaExpress", kind: "deals", category: "family", label: "Teen pizza + drink £12", url: "https://www.pizzaexpress.com/terms-and-conditions/teen-pizza-and-drink", checked: "2026-12-10" },
];

const DAY = 86400;
const ymd = (s: string, endOfDay = false) => Math.floor(Date.parse(s + "T00:00:00Z") / 1000) + (endOfDay ? DAY - 1 : 0);

export function onlineOffers(nowSec: number): Candidate[] {
  const out: Candidate[] = [];
  for (const r of ROWS) {
    const checked = ymd(r.checked);
    const end = Math.min(checked + (r.days ?? 14) * DAY, r.until ? ymd(r.until, true) : Infinity);
    if (end <= nowSec) continue;
    out.push({
      extId: `curated:${r.brand}:${r.title}`.slice(0, 190),
      type: r.kind, category: r.category, title: r.title, placeName: r.brand, startAt: checked, endAt: end,
      valueLabel: r.label, sourceUrl: r.url, website: r.website, online: true, checkedAt: checked,
    });
  }
  return out;
}

/*
  Local Brighton offers (Muse, verified on each brand's own page 6 Dec 2026, BN postcodes). Shown near the place, link-only.
  They expire on their own end date, or 7 days after the check. Online-only versions (Waterstones, TK Maxx, HMV) are not repeated here.
*/
type Local = { title: string; place: string; postcode: string; kind: "free" | "deals" | "clearance"; category: Candidate["category"]; label: string; url: string; until?: string; checked: string };
const LOCAL: Local[] = [
  { title: "Waitrose Lunch Meal Deal £5.50", place: "Waitrose Western Road", postcode: "BN1 2LA", kind: "deals", category: "supermarket", label: "£5.50", url: "https://www.waitrose.com/ecom/shop/featured/offers/meal-deals/96782", checked: "2026-12-06" },
  { title: "Waitrose No.1 Dine In for 2 £15", place: "Waitrose Western Road", postcode: "BN1 2LA", kind: "deals", category: "supermarket", label: "£15", url: "https://www.waitrose.com/ecom/shop/featured/meal-deals/109", until: "2026-12-29", checked: "2026-12-06" },
  { title: "M&S Slow Cooked Dine In £12 for two", place: "M&S Foodhall Carden Avenue", postcode: "BN1 8LW", kind: "deals", category: "supermarket", label: "£12 for two", url: "https://www.marksandspencer.com/food/l/ready-to-cook/mands-dine-in/slow-cooked-dine-in", checked: "2026-12-06" },
  { title: "Iceland 3 for £5 Mix and Match", place: "Iceland Hove", postcode: "BN3 3YH", kind: "deals", category: "supermarket", label: "3 for £5", url: "https://www.iceland.co.uk/offers/3-for-5-mix-and-match", checked: "2026-12-06" },
  { title: "Kids Eat Free at Bella Italia Brighton", place: "Bella Italia Brighton", postcode: "BN1 1HH", kind: "free", category: "food", label: "Kids eat free", url: "https://www.bellaitalia.co.uk/kids-eat-free-brighton", checked: "2026-12-06" },
  { title: "Christmas Starter and Main for £20", place: "PizzaExpress Brighton Jubilee Street", postcode: "BN1 1GE", kind: "deals", category: "food", label: "£20", url: "https://www.pizzaexpress.com/christmas-2-for-20", until: "2027-01-04", checked: "2026-12-06" },
  { title: "Zizzi Brighton 2-Course Lunch Menu £15.95", place: "Zizzi Brighton", postcode: "BN1 1HE", kind: "deals", category: "food", label: "£15.95", url: "https://www.zizzi.co.uk/italian-restaurants/south-east/brighton/menus/2-course-lunch-menu", checked: "2026-12-06" },
  { title: "2 for £13 Classic Cocktails All Day", place: "Las Iguanas Brighton", postcode: "BN1 1GE", kind: "deals", category: "food", label: "2 for £13", url: "https://www.iguanas.co.uk/happy-hour-offer", checked: "2026-12-06" },
  { title: "ASK Italian Christmas Set Menu from £24.95", place: "ASK Italian Brighton", postcode: "BN1 1AF", kind: "deals", category: "food", label: "£24.95", url: "https://www.askitalian.co.uk/occasions/christmas", until: "2027-01-04", checked: "2026-12-06" },
  { title: "20% Off Food and Drink for Students", place: "Honest Burgers Brighton", postcode: "BN1 1AH", kind: "deals", category: "food", label: "20% off", url: "https://www.honestburgers.co.uk/student-offer/", checked: "2026-12-06" },
  { title: "20p off drink with reusable cup at GAIL's", place: "GAIL's Bakery Brighton", postcode: "BN1 1YE", kind: "deals", category: "food", label: "20p off", url: "https://gails.com/pages/faqs", checked: "2026-12-06" },
  { title: "15% off for students at Flour Pot Elm Grove", place: "The Flour Pot Bakery Elm Grove", postcode: "BN2 3DB", kind: "deals", category: "food", label: "15% off", url: "https://theflourpot.co.uk/pages/terms-conditions-1", checked: "2026-12-06" },
  { title: "Free home delivery over £30 at Flour Pot", place: "The Flour Pot Bakery Sydney Street", postcode: "BN1 4EP", kind: "deals", category: "food", label: "Free delivery £30+", url: "https://theflourpot.co.uk/collections/bread", checked: "2026-12-06" },
  { title: "Brighton i360 Family Saver package from £25", place: "Brighton i360 Brighton", postcode: "BN1 2LN", kind: "deals", category: "tickets", label: "£25", url: "https://www.brightoni360.co.uk/experiences/family-saver", checked: "2026-12-06" },
  { title: "SEA LIFE Brighton: under-2s go free", place: "SEA LIFE Brighton", postcode: "BN2 1TB", kind: "free", category: "tickets", label: "Under-2s free", url: "https://www.visitsealife.com/brighton/tickets-prices/", checked: "2026-12-06" },
  { title: "Palace Pier Supersaver wristband online from £24", place: "Brighton Palace Pier Brighton", postcode: "BN2 1TW", kind: "deals", category: "tickets", label: "£24", url: "https://www.brightonpier.co.uk/explore/book-wristbands/", checked: "2026-12-06" },
  { title: "Brighton Dome group of 10+ saves 10% on tickets", place: "Brighton Dome Brighton", postcode: "BN1 1UE", kind: "deals", category: "tickets", label: "10% off groups", url: "https://brightondome.org/plan-your-visit/booking-tickets/", checked: "2026-12-06" },
  { title: "Sports Direct Trainers Sale Up to 70% Off", place: "Sports Direct Brighton", postcode: "BN1 1RG", kind: "clearance", category: "fashion", label: "Up to 70% Off", url: "https://www.sportsdirect.com/sale/trainers", checked: "2026-12-06" },
  { title: "Superdrug Free Nails Inc Gift with £12 Spend", place: "Superdrug Brighton", postcode: "BN1 2TF", kind: "deals", category: "beauty", label: "Free gift £12+", url: "https://www.superdrug.com/nails-inc/b/413034", checked: "2026-12-06" },
  // Muse UK-wide sweep, 10 Dec 2026 (batch 4: free things in big cities)
  { title: "Tate Modern: free entry", place: "Tate Modern", postcode: "SE1 9TG", kind: "free", category: "entertainment", label: "Free entry", url: "https://www.tate.org.uk/visit/tate-modern", checked: "2026-12-10" },
  { title: "British Museum: free entry", place: "British Museum", postcode: "WC1B 3DG", kind: "free", category: "entertainment", label: "Free entry", url: "https://www.britishmuseum.org/visit", checked: "2026-12-10" },
  { title: "V&A South Kensington: free entry", place: "V&A South Kensington", postcode: "SW7 2RL", kind: "free", category: "entertainment", label: "Free entry", url: "https://www.vam.ac.uk/south-kensington/visit", checked: "2026-12-10" },
  { title: "Hove Museum of Creativity: free entry", place: "Hove Museum of Creativity", postcode: "BN3 2AU", kind: "free", category: "entertainment", label: "Free entry", url: "https://brightonmuseums.org.uk/hove-museum-of-creativity/plan-your-visit/", until: "2026-12-21", checked: "2026-12-10" },
  { title: "Mindful Colouring (Thursdays 10am-12pm, drop in)", place: "Jubilee Library Brighton", postcode: "BN1 1GE", kind: "free", category: "community", label: "Free drop-in", url: "https://www.brighton-hove.gov.uk/libraries-leisure-and-arts/events-libraries/mindful-colouring-jubilee-library-1", until: "2026-12-31", checked: "2026-12-10" },
  { title: "Free Christmas markets, 12 Dec", place: "National Football Museum", postcode: "M4 3BG", kind: "free", category: "entertainment", label: "Free to enter", url: "https://nationalfootballmuseum.com/events/", until: "2026-12-12", checked: "2026-12-10" },
  { title: "Sagarika Sundaram: Reservoir (free exhibition to 10 Jan)", place: "Henry Moore Institute", postcode: "LS1 3AH", kind: "free", category: "entertainment", label: "Free exhibition", url: "https://henry-moore.org/henry-moore-institute/whats-on-henry-moore-institute/", until: "2026-12-23", checked: "2026-12-10" },
  { title: "Meet and Make creative session, Fri 11 Dec", place: "Leeds Art Gallery", postcode: "LS1 3AA", kind: "free", category: "entertainment", label: "Free session", url: "https://museumsandgalleries.leeds.gov.uk/whats-on/meet-and-make-5pnz", until: "2026-12-11", checked: "2026-12-10" },
  { title: "Leeds City Museum: free entry, no ticket needed", place: "Leeds City Museum", postcode: "LS2 8BH", kind: "free", category: "entertainment", label: "Free entry", url: "https://www.museumsandgalleries.leeds.gov.uk/visit-leeds-city-museum-5xnz", checked: "2026-12-10" },
  { title: "Birmingham Museum and Art Gallery: free entry", place: "Birmingham Museum and Art Gallery", postcode: "B3 3DH", kind: "free", category: "entertainment", label: "Free entry", url: "https://www.birminghammuseums.org.uk/birmingham-museum-and-art-gallery", checked: "2026-12-10" },
  { title: "Spot Santa walkabouts", place: "Birmingham Museum and Art Gallery", postcode: "B3 3DH", kind: "free", category: "entertainment", label: "Free Santa", url: "https://www.birminghammuseums.org.uk/events/spot-santa-at-birmingham-museum-art-gallery", until: "2026-12-23", checked: "2026-12-10" },
  { title: "Marvellous Makers: free Sunday family crafts", place: "Birmingham Museum and Art Gallery", postcode: "B3 3DH", kind: "free", category: "family", label: "Free family crafts", url: "https://www.birminghammuseums.org.uk/events/marvellous-makers", until: "2026-12-27", checked: "2026-12-10" },
  { title: "Book chat book club, Sat 19 Dec", place: "Library of Birmingham", postcode: "B1 2ND", kind: "free", category: "community", label: "Free book club", url: "https://www.birmingham.gov.uk/events/event/5530/book_chat_book_club", until: "2026-12-19", checked: "2026-12-10" },
  { title: "Museum of Liverpool: free entry", place: "Museum of Liverpool", postcode: "L3 1DG", kind: "free", category: "entertainment", label: "Free entry", url: "https://www.liverpoolmuseums.org.uk/museum-of-liverpool", checked: "2026-12-10" },
  { title: "Blackler's Father Christmas, free display to 10 Jan", place: "Museum of Liverpool", postcode: "L3 1DG", kind: "free", category: "entertainment", label: "Free display", url: "https://www.liverpoolmuseums.org.uk/whatson/museum-of-liverpool/exhibition/blacklers-father-christmas", until: "2027-01-10", checked: "2026-12-10" },
  { title: "Little Book Stop: take a book, leave a book", place: "Albert Dock waterfront Liverpool", postcode: "L3 1DG", kind: "free", category: "community", label: "Free book swap", url: "https://liverpoolbidcompany.com/little-book-stop/", checked: "2026-12-10" },
  { title: "Bristol Museum and Art Gallery: free entry", place: "Bristol Museum and Art Gallery", postcode: "BS8 1RL", kind: "free", category: "entertainment", label: "Free entry", url: "https://www.bristolmuseums.org.uk/bristol-museum-and-art-gallery/", checked: "2026-12-10" },
  { title: "Mari Lwyd and Hunting of the Wren performances", place: "St Fagans National Museum of History", postcode: "CF5 6XB", kind: "free", category: "entertainment", label: "Free performances", url: "https://museum.wales/stfagans/whatson/12761/Christmas-Traditions-The-Mari-Lwyd--Hunting-of-the-Wren-Performances/", until: "2026-12-13", checked: "2026-12-10" },
  { title: "Crafty Wednesday family craft, 30 Dec", place: "Museum of Cardiff", postcode: "CF10 1BH", kind: "free", category: "family", label: "Free family craft", url: "https://cardiffmuseum.com/whatson/crafty-wednesday-9/", until: "2026-12-30", checked: "2026-12-10" },
  { title: "Kelvingrove Art Gallery and Museum: free entry", place: "Kelvingrove Art Gallery and Museum", postcode: "G3 8AG", kind: "free", category: "entertainment", label: "Free entry", url: "https://www.glasgowlife.org.uk/museums/venues/kelvingrove-art-gallery-and-museum", checked: "2026-12-10" },
  { title: "Riverside Museum: free entry", place: "Riverside Museum", postcode: "G3 8RS", kind: "free", category: "entertainment", label: "Free entry", url: "https://www.glasgowlife.org.uk/museums/venues/riverside-museum", checked: "2026-12-10" },
  { title: "Children's winter craft and story session, Thu 17 Dec", place: "Mitchell Library Glasgow", postcode: "G3 7DN", kind: "free", category: "family", label: "Free kids session", url: "https://www.glasgowlife.org.uk/event/2/childrens-winter-craft-and-story-sessions", until: "2026-12-17", checked: "2026-12-10" },
  { title: "Festive tours (last tour Tue 15 Dec 2pm)", place: "The Burrell Collection", postcode: "G43 1AT", kind: "free", category: "entertainment", label: "Free tours", url: "https://www.glasgowlife.org.uk/event/1/festive-tours", until: "2026-12-15", checked: "2026-12-10" },
  { title: "National Museum of Scotland: free entry", place: "National Museum of Scotland", postcode: "EH1 1JF", kind: "free", category: "entertainment", label: "Free entry", url: "https://www.nms.ac.uk/national-museum-of-scotland/plan-your-visit", checked: "2026-12-10" },
  { title: "Scottish National Gallery: free admission", place: "Scottish National Gallery", postcode: "EH2 2EL", kind: "free", category: "entertainment", label: "Free entry", url: "https://www.nationalgalleries.org/visit/scottish-national-gallery", checked: "2026-12-10" },
  { title: "Drawn Together festive sketching, 28-31 Dec", place: "National Museum of Scotland", postcode: "EH1 1JF", kind: "free", category: "family", label: "Free drop-in", url: "https://www.nms.ac.uk/events/drawn-together", until: "2026-12-31", checked: "2026-12-10" },
];

export function localOffers(nowSec: number): Candidate[] {
  const out: Candidate[] = [];
  for (const r of LOCAL) {
    const checked = ymd(r.checked);
    const end = Math.min(checked + 7 * DAY, r.until ? ymd(r.until, true) : Infinity);
    if (end <= nowSec) continue;
    out.push({
      extId: `curated-local:${r.place}:${r.title}`.slice(0, 190),
      type: r.kind, category: r.category, title: r.title, placeName: r.place, postcode: r.postcode, startAt: checked, endAt: end,
      valueLabel: r.label, sourceUrl: r.url, checkedAt: checked,
    });
  }
  return out;
}

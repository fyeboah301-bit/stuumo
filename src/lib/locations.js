// Shared country / city data for the registration flow and the profile editor.

export const COUNTRIES = [
  'Ghana', 'Nigeria', 'Kenya', 'South Africa', 'Uganda', 'Tanzania', 'Rwanda', 'Zambia',
  'Zimbabwe', 'Ethiopia', 'Cameroon', 'Senegal', 'Ivory Coast', 'Benin', 'Togo', 'Liberia',
  'Sierra Leone', 'Gambia', 'United Kingdom', 'United States', 'Canada', 'Germany',
  'France', 'Netherlands', 'Australia', 'Other',
]

export const CITIES = {
  Ghana: ['Accra', 'Kumasi', 'Sekondi-Takoradi', 'Tamale', 'Cape Coast', 'Koforidua', 'Ho', 'Sunyani', 'Bolgatanga', 'Wa', 'Techiman', 'Goaso', 'Damongo', 'Nalerigu', 'Dambai', 'Sefwi Wiawso'],
  Nigeria: ['Lagos', 'Abuja', 'Kano', 'Ibadan', 'Benin City', 'Port Harcourt', 'Kaduna', 'Enugu', 'Onitsha', 'Aba', 'Warri', 'Ilorin', 'Jos', 'Zaria', 'Owerri', 'Uyo', 'Abeokuta', 'Sokoto', 'Maiduguri', 'Calabar'],
  Kenya: ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret', 'Thika', 'Malindi', 'Kitale', 'Machakos', 'Nyeri', 'Garissa', 'Kisii'],
  'South Africa': ['Johannesburg', 'Cape Town', 'Durban', 'Pretoria', 'Port Elizabeth', 'Bloemfontein', 'East London', 'Polokwane', 'Nelspruit', 'Kimberley'],
  Uganda: ['Kampala', 'Gulu', 'Lira', 'Mbarara', 'Jinja', 'Mbale', 'Mukono', 'Kasese', 'Masaka', 'Entebbe'],
  Tanzania: ['Dar es Salaam', 'Mwanza', 'Arusha', 'Dodoma', 'Mbeya', 'Morogoro', 'Zanzibar City', 'Tanga', 'Kahama', 'Tabora'],
  Rwanda: ['Kigali', 'Butare', 'Gitarama', 'Musanze', 'Byumba', 'Cyangugu', 'Gisenyi'],
  Zambia: ['Lusaka', 'Kitwe', 'Ndola', 'Kabwe', 'Chingola', 'Mufulira', 'Livingstone', 'Luanshya'],
  Zimbabwe: ['Harare', 'Bulawayo', 'Chitungwiza', 'Mutare', 'Gweru', 'Kwekwe', 'Kadoma', 'Masvingo'],
  Ethiopia: ['Addis Ababa', 'Dire Dawa', 'Mekelle', 'Gondar', 'Hawassa', 'Bahir Dar', 'Dessie', 'Jimma'],
  Cameroon: ['Yaoundé', 'Douala', 'Garoua', 'Bamenda', 'Maroua', 'Bafoussam', 'Ngaoundéré'],
  Senegal: ['Dakar', 'Thiès', 'Saint-Louis', 'Kaolack', 'Ziguinchor', 'Mbour', 'Diourbel'],
  'Ivory Coast': ['Abidjan', 'Bouaké', 'Daloa', 'Yamoussoukro', 'San-Pédro', 'Korhogo'],
  'United Kingdom': ['London', 'Manchester', 'Birmingham', 'Leeds', 'Glasgow', 'Sheffield', 'Bradford', 'Liverpool', 'Edinburgh', 'Bristol', 'Cardiff', 'Leicester', 'Coventry', 'Nottingham', 'Newcastle', 'Aberdeen', 'Oxford', 'Cambridge'],
  'United States': ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix', 'Philadelphia', 'San Antonio', 'San Diego', 'Dallas', 'San Jose', 'Austin', 'Atlanta', 'Boston', 'Seattle', 'Washington DC', 'Miami', 'Denver', 'Baltimore', 'Charlotte', 'Detroit'],
  Canada: ['Toronto', 'Montreal', 'Vancouver', 'Calgary', 'Edmonton', 'Ottawa', 'Winnipeg', 'Quebec City', 'Hamilton', 'Kitchener', 'Halifax', 'Victoria'],
  Germany: ['Berlin', 'Hamburg', 'Munich', 'Cologne', 'Frankfurt', 'Stuttgart', 'Düsseldorf', 'Leipzig', 'Dortmund', 'Essen', 'Dresden', 'Nuremberg'],
  France: ['Paris', 'Marseille', 'Lyon', 'Toulouse', 'Nice', 'Nantes', 'Montpellier', 'Strasbourg', 'Bordeaux', 'Lille', 'Rennes'],
  Netherlands: ['Amsterdam', 'Rotterdam', 'The Hague', 'Utrecht', 'Eindhoven', 'Tilburg', 'Groningen', 'Almere', 'Breda', 'Nijmegen'],
  Australia: ['Sydney', 'Melbourne', 'Brisbane', 'Perth', 'Adelaide', 'Gold Coast', 'Newcastle', 'Canberra', 'Wollongong', 'Hobart'],
}

// Legacy non-capital towns -> their region's capital (for normalising old saved cities)
const LEGACY_CITY = {
  'abokobi':'Accra','ashaiman':'Accra','tema':'Accra','teshie':'Accra','madina':'Accra','nungua':'Accra','dansoman':'Accra','adenta':'Accra','adentan':'Accra','dome':'Accra','achimota':'Accra','lapaz':'Accra','la':'Accra','osu':'Accra','spintex':'Accra','kaneshie':'Accra','legon':'Accra','pokuase':'Accra','amasaman':'Accra','weija':'Accra','gbawe':'Accra','sakumono':'Accra','kasoa':'Cape Coast',
  'obuasi':'Kumasi','ejisu':'Kumasi','konongo':'Kumasi','mampong':'Kumasi','bekwai':'Kumasi','offinso':'Kumasi','asokore mampong':'Kumasi',
  'nkawkaw':'Koforidua','nsawam':'Koforidua','suhum':'Koforidua','akosombo':'Koforidua','begoro':'Koforidua','mpraeso':'Koforidua','akim oda':'Koforidua','oda':'Koforidua','kibi':'Koforidua','new tafo':'Koforidua','aburi':'Koforidua',
  'hohoe':'Ho','aflao':'Ho','keta':'Ho','kpando':'Ho','denu':'Ho','anloga':'Ho','sogakope':'Ho',
  'winneba':'Cape Coast','agona swedru':'Cape Coast','swedru':'Cape Coast','dunkwa-on-offin':'Cape Coast','dunkwa':'Cape Coast','elmina':'Cape Coast','mankessim':'Cape Coast','saltpond':'Cape Coast','apam':'Cape Coast',
  'berekum':'Sunyani','dormaa ahenkro':'Sunyani','dormaa':'Sunyani','wenchi':'Sunyani','nsoatre':'Sunyani',
  'kintampo':'Techiman','atebubu':'Techiman','nkoranza':'Techiman','yeji':'Techiman',
  'takoradi':'Sekondi-Takoradi','sekondi':'Sekondi-Takoradi','tarkwa':'Sekondi-Takoradi','axim':'Sekondi-Takoradi','prestea':'Sekondi-Takoradi','shama':'Sekondi-Takoradi','agona nkwanta':'Sekondi-Takoradi',
  'yendi':'Tamale','savelugu':'Tamale','gushegu':'Tamale','bimbilla':'Tamale','tolon':'Tamale',
  'bawku':'Bolgatanga','navrongo':'Bolgatanga','zebilla':'Bolgatanga',
  'lawra':'Wa','jirapa':'Wa','nadowli':'Wa','tumu':'Wa',
  'bechem':'Goaso','hwidiem':'Goaso','kenyasi':'Goaso','duayaw nkwanta':'Goaso',
  'bibiani':'Sefwi Wiawso','sefwi bekwai':'Sefwi Wiawso','juaboso':'Sefwi Wiawso','enchi':'Sefwi Wiawso',
}
const GH_CAPITAL_SET = new Set(['accra','kumasi','sekondi-takoradi','tamale','cape coast','koforidua','ho','sunyani','bolgatanga','wa','techiman','goaso','damongo','nalerigu','dambai','sefwi wiawso'])

export function normalizeCity(city) {
  if (!city || typeof city !== 'string') return city
  const k = city.trim().toLowerCase()
  if (GH_CAPITAL_SET.has(k)) return city.trim()
  return LEGACY_CITY[k] || city
}

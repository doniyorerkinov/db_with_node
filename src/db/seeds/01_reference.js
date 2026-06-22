const { query, batchInsert } = require('../connection');

const COUNTRIES = [
  { code: 'US', name: 'United States', phone_code: '+1' },
  { code: 'GB', name: 'United Kingdom', phone_code: '+44' },
  { code: 'DE', name: 'Germany', phone_code: '+49' },
  { code: 'FR', name: 'France', phone_code: '+33' },
  { code: 'JP', name: 'Japan', phone_code: '+81' },
  { code: 'CN', name: 'China', phone_code: '+86' },
  { code: 'KR', name: 'South Korea', phone_code: '+82' },
  { code: 'TW', name: 'Taiwan', phone_code: '+886' },
  { code: 'CA', name: 'Canada', phone_code: '+1' },
  { code: 'AU', name: 'Australia', phone_code: '+61' },
  { code: 'NL', name: 'Netherlands', phone_code: '+31' },
  { code: 'SE', name: 'Sweden', phone_code: '+46' },
  { code: 'CH', name: 'Switzerland', phone_code: '+41' },
  { code: 'IT', name: 'Italy', phone_code: '+39' },
  { code: 'ES', name: 'Spain', phone_code: '+34' },
  { code: 'PL', name: 'Poland', phone_code: '+48' },
  { code: 'BR', name: 'Brazil', phone_code: '+55' },
  { code: 'IN', name: 'India', phone_code: '+91' },
  { code: 'SG', name: 'Singapore', phone_code: '+65' },
  { code: 'AE', name: 'UAE', phone_code: '+971' },
  { code: 'MX', name: 'Mexico', phone_code: '+52' },
  { code: 'TR', name: 'Turkey', phone_code: '+90' },
  { code: 'ZA', name: 'South Africa', phone_code: '+27' },
  { code: 'NG', name: 'Nigeria', phone_code: '+234' },
  { code: 'AR', name: 'Argentina', phone_code: '+54' },
];

const CITIES_PER_COUNTRY = {
  US: ['New York','Los Angeles','Chicago','Houston','Phoenix','Philadelphia','San Antonio','San Diego','Dallas','San Jose','Austin','Jacksonville','Fort Worth','Columbus','Charlotte'],
  GB: ['London','Birmingham','Leeds','Glasgow','Sheffield','Bradford','Edinburgh','Liverpool','Manchester','Bristol'],
  DE: ['Berlin','Hamburg','Munich','Cologne','Frankfurt','Stuttgart','Düsseldorf','Dortmund','Essen','Leipzig'],
  FR: ['Paris','Marseille','Lyon','Toulouse','Nice','Nantes','Strasbourg','Montpellier','Bordeaux','Lille'],
  JP: ['Tokyo','Osaka','Nagoya','Sapporo','Fukuoka','Kobe','Kawasaki','Kyoto','Saitama','Hiroshima'],
  CN: ['Shanghai','Beijing','Shenzhen','Guangzhou','Chengdu','Tianjin','Wuhan','Dongguan','Chongqing','Nanjing'],
  KR: ['Seoul','Busan','Incheon','Daegu','Daejeon','Gwangju','Suwon','Ulsan','Changwon','Goyang'],
  TW: ['Taipei','Kaohsiung','Taichung','Tainan','Hsinchu','Keelung'],
  CA: ['Toronto','Montreal','Vancouver','Calgary','Edmonton','Ottawa','Winnipeg','Quebec City','Hamilton','Kitchener'],
  AU: ['Sydney','Melbourne','Brisbane','Perth','Adelaide','Gold Coast','Canberra','Newcastle','Wollongong'],
  NL: ['Amsterdam','Rotterdam','The Hague','Utrecht','Eindhoven','Tilburg','Groningen','Almere'],
  SE: ['Stockholm','Gothenburg','Malmö','Uppsala','Västerås','Örebro','Linköping','Helsingborg'],
  CH: ['Zurich','Geneva','Basel','Bern','Lausanne','Winterthur','St. Gallen'],
  IT: ['Rome','Milan','Naples','Turin','Palermo','Genoa','Bologna','Florence','Bari','Catania'],
  ES: ['Madrid','Barcelona','Valencia','Seville','Zaragoza','Málaga','Murcia','Palma','Las Palmas','Bilbao'],
  PL: ['Warsaw','Kraków','Łódź','Wrocław','Poznań','Gdańsk','Szczecin','Bydgoszcz','Lublin'],
  BR: ['São Paulo','Rio de Janeiro','Brasília','Salvador','Fortaleza','Belo Horizonte','Manaus','Curitiba','Recife'],
  IN: ['Mumbai','Delhi','Bangalore','Hyderabad','Ahmedabad','Chennai','Kolkata','Pune','Jaipur','Lucknow'],
  SG: ['Singapore'],
  AE: ['Dubai','Abu Dhabi','Sharjah','Ajman','Ras Al Khaimah'],
  MX: ['Mexico City','Guadalajara','Monterrey','Puebla','Tijuana','León','Juárez','Torreón','Querétaro'],
  TR: ['Istanbul','Ankara','Izmir','Bursa','Adana','Gaziantep','Konya','Antalya','Kayseri'],
  ZA: ['Johannesburg','Cape Town','Durban','Pretoria','Port Elizabeth','Bloemfontein'],
  NG: ['Lagos','Kano','Ibadan','Abuja','Port Harcourt','Benin City','Maiduguri'],
  AR: ['Buenos Aires','Córdoba','Rosario','Mendoza','Tucumán','La Plata','Mar del Plata'],
};

// Federal / state-based countries get a real region; unitary/city-states stay NULL (realistic).
const STATES_BY_COUNTRY = {
  US: ['California','Texas','New York','Florida','Illinois','Pennsylvania','Arizona','Ohio','Washington','Georgia'],
  CA: ['Ontario','Quebec','British Columbia','Alberta','Manitoba','Nova Scotia'],
  AU: ['New South Wales','Victoria','Queensland','Western Australia','South Australia','Tasmania'],
  DE: ['Bavaria','Berlin','Hesse','Saxony','North Rhine-Westphalia','Baden-Württemberg'],
  IN: ['Maharashtra','Delhi','Karnataka','Tamil Nadu','Gujarat','West Bengal','Telangana'],
  BR: ['São Paulo','Rio de Janeiro','Minas Gerais','Bahia','Paraná','Amazonas'],
  MX: ['Jalisco','Nuevo León','Mexico City','Puebla','Baja California','Querétaro'],
};

const CURRENCIES = [
  { code: 'USD', name: 'US Dollar', symbol: '$', exchange_rate: 1.0 },
  { code: 'EUR', name: 'Euro', symbol: '€', exchange_rate: 0.92 },
  { code: 'GBP', name: 'British Pound', symbol: '£', exchange_rate: 0.79 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', exchange_rate: 149.5 },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥', exchange_rate: 7.24 },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩', exchange_rate: 1325.0 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'CA$', exchange_rate: 1.36 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', exchange_rate: 1.53 },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'Fr', exchange_rate: 0.88 },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr', exchange_rate: 10.42 },
  { code: 'PLN', name: 'Polish Zloty', symbol: 'zł', exchange_rate: 4.02 },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$', exchange_rate: 4.97 },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', exchange_rate: 83.1 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', exchange_rate: 1.34 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ', exchange_rate: 3.67 },
];

const UNITS = [
  { code: 'PCS', name: 'Pieces', unit_type: 'count' },
  { code: 'BOX', name: 'Box', unit_type: 'count' },
  { code: 'PACK', name: 'Pack', unit_type: 'count' },
  { code: 'KG', name: 'Kilogram', unit_type: 'weight' },
  { code: 'G', name: 'Gram', unit_type: 'weight' },
  { code: 'LB', name: 'Pound', unit_type: 'weight' },
  { code: 'L', name: 'Litre', unit_type: 'volume' },
  { code: 'ML', name: 'Millilitre', unit_type: 'volume' },
  { code: 'M', name: 'Metre', unit_type: 'length' },
  { code: 'CM', name: 'Centimetre', unit_type: 'length' },
];

async function seedReference() {
  console.log('  Seeding countries...');
  for (const c of COUNTRIES) {
    await query(
      `INSERT INTO countries (code, name, phone_code) VALUES ($1, $2, $3) ON CONFLICT (code) DO NOTHING`,
      [c.code, c.name, c.phone_code]
    );
  }

  console.log('  Seeding cities...');
  const countryRows = await query('SELECT id, code FROM countries');
  const countryMap = Object.fromEntries(countryRows.rows.map(r => [r.code, r.id]));
  const cityRows = [];
  let postalBase = 10000;
  for (const [code, cities] of Object.entries(CITIES_PER_COUNTRY)) {
    const cid = countryMap[code];
    if (!cid) continue;
    const states = STATES_BY_COUNTRY[code];
    for (const city of cities) {
      cityRows.push({
        country_id: cid,
        name: city,
        state: states ? states[Math.floor(Math.random() * states.length)] : null,
        postal_code: String(postalBase++).padStart(5, '0'),
        latitude: (Math.random() * 140 - 70).toFixed(6),
        longitude: (Math.random() * 360 - 180).toFixed(6),
      });
    }
  }
  await batchInsert('cities', ['country_id','name','state','postal_code','latitude','longitude'], cityRows);

  console.log('  Seeding currencies...');
  for (const c of CURRENCIES) {
    await query(
      `INSERT INTO currencies (code, name, symbol, exchange_rate) VALUES ($1,$2,$3,$4) ON CONFLICT (code) DO NOTHING`,
      [c.code, c.name, c.symbol, c.exchange_rate]
    );
  }

  console.log('  Seeding units of measure...');
  for (const u of UNITS) {
    await query(
      `INSERT INTO units_of_measure (code, name, unit_type) VALUES ($1,$2,$3) ON CONFLICT (code) DO NOTHING`,
      [u.code, u.name, u.unit_type]
    );
  }

  console.log('  Seeding tax rates...');
  const allCountries = await query('SELECT id, code FROM countries');
  const taxData = [
    { code: 'US', name: 'US Sales Tax', rate: 0.0875, type: 'SALES_TAX' },
    { code: 'GB', name: 'UK VAT Standard', rate: 0.20, type: 'VAT' },
    { code: 'DE', name: 'German VAT Standard', rate: 0.19, type: 'VAT' },
    { code: 'FR', name: 'French VAT Standard', rate: 0.20, type: 'VAT' },
    { code: 'JP', name: 'Japan Consumption Tax', rate: 0.10, type: 'GST' },
    { code: 'AU', name: 'Australian GST', rate: 0.10, type: 'GST' },
    { code: 'CA', name: 'Canada GST', rate: 0.05, type: 'GST' },
    { code: 'IN', name: 'India GST', rate: 0.18, type: 'GST' },
    { code: 'SG', name: 'Singapore GST', rate: 0.09, type: 'GST' },
    { code: 'AE', name: 'UAE VAT', rate: 0.05, type: 'VAT' },
  ];
  const cMap = Object.fromEntries(allCountries.rows.map(r => [r.code, r.id]));
  for (const t of taxData) {
    await query(
      `INSERT INTO tax_rates (country_id, name, rate, tax_type, effective_from) VALUES ($1,$2,$3,$4,$5)`,
      [cMap[t.code], t.name, t.rate, t.type, '2024-01-01']
    );
  }

  // Superseded historical rates (closed periods) so effective_to is populated & queryable.
  const historicalTax = [
    { code: 'US', name: 'US Sales Tax (2023)', rate: 0.0825, type: 'SALES_TAX' },
    { code: 'GB', name: 'UK VAT Standard (2023)', rate: 0.20, type: 'VAT' },
    { code: 'DE', name: 'German VAT Standard (2023)', rate: 0.19, type: 'VAT' },
    { code: 'IN', name: 'India GST (2023)', rate: 0.15, type: 'GST' },
  ];
  for (const t of historicalTax) {
    await query(
      `INSERT INTO tax_rates (country_id, name, rate, tax_type, is_active, effective_from, effective_to)
       VALUES ($1,$2,$3,$4,FALSE,$5,$6)`,
      [cMap[t.code], t.name, t.rate, t.type, '2023-01-01', '2023-12-31']
    );
  }

  console.log('  Reference data done.');
}

module.exports = { seedReference };

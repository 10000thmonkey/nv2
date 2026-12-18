// Icon of each room amenity, as the old navalachy.cz shows it.
const amenityIcons: Record<string, string> = {
  'Elektrický sporák a trouba': 'amenity-2',
  'Espresso Kávovar': 'amenity-11',
  'French press': 'amenity-7',
  'Kuchyňské nádobí': 'amenity-5',
  'Lednice': 'amenity-3',
  'Mikrovlnka': 'amenity-22',
  'Mrazák': 'amenity-4',
  'Pračka': 'amenity-10',
  'Toustovač': 'amenity-8',
  'Varná konvice': 'amenity-6',
  'Základní koření': 'amenity-9',
  'DVD': 'amenity-16',
  'Knihy': 'amenity-32',
  'Kytara': 'amenity-18',
  'Lékárnička': 'amenity-21',
  'Piano': 'amenity-17',
  'Stolní hry': 'amenity-19',
  'Televize': 'amenity-12',
  'Vnitřní krb': 'amenity-14',
  'WIFI': 'amenity-13',
  'Wi-fi': 'amenity-13',
  'Žehlička': 'amenity-28',
  'Dětská postýlka': 'amenity-24',
  'Ložní prádlo a ručníky': 'amenity-23',
  'Stolní lampy': 'amenity-27',
  'Fén na vlasy': 'amenity-29',
  'Infra Sauna': 'amenity-38',
  'Šatní skříň': 'amenity-26',
  'Sprchový kout': 'amenity-36',
  'Vana': 'amenity-37',
  'Bazén': 'amenity-34',
  'Gril': 'amenity-31',
  'Ohniště': 'amenity-30',
  'Kamínka': 'amenity-15',
  'Parkování na pozemku': 'amenity-35',
  'Venkovní krb': 'amenity-33',
  'Ramínka': 'amenity-25',
}

export function NvIcon({ name, className = '' }: { name: string; className?: string }) {
  const icon = amenityIcons[name] || 'amenity-13'
  return <i aria-hidden="true" className={`nvicon nvicon-${icon} ${className}`} />
}

export function BasicIcon({ name, className = '' }: { name: 'group' | 'beds' | 'wifi' | 'pets' | 'party' | 'parking'; className?: string }) {
  return <i aria-hidden="true" className={`nvicon nvicon-${name} ${className}`} />
}

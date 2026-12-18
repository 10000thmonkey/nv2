const amenityIcons: Record<string, string> = {
  'Kamínka': 'amenity-13', 'Knihy': 'amenity-9', 'Televize': 'amenity-14', 'WIFI': 'wifi', 'Wi-fi': 'wifi',
  'Gril': 'amenity-8', 'Parkování na pozemku': 'parking', 'Venkovní krb': 'amenity-33', 'Elektrický sporák a trouba': 'kuchyne',
  'Kuchyňské nádobí': 'amenity-28', 'Lednice': 'amenity-6', 'Mrazák': 'amenity-12', 'Pračka': 'amenity-26', 'Varná konvice': 'amenity-17',
  'Základní koření': 'amenity-27', 'Dětská postýlka': 'kids', 'Ložní prádlo a ručníky': 'amenity-4', 'Šatní skříň': 'amenity-19',
  'Stolní lampy': 'amenity-30', 'Fén na vlasy': 'amenity-25', 'Ramínka': 'amenity-35', 'DVD': 'amenity-10', 'French press': 'amenity-21',
  'Mikrovlnka': 'amenity-22', 'Ohniště': 'amenity-18', 'Espresso Kávovar': 'amenity-3', 'Toustovač': 'amenity-23', 'Kytara': 'amenity-5',
  'Lékárnička': 'amenity-7', 'Piano': 'amenity-31', 'Stolní hry': 'amenity-29', 'Vnitřní krb': 'amenity-32', 'Žehlička': 'amenity-20',
  'Bazén': 'amenity-15', 'Infra Sauna': 'amenity-2', 'Sprchový kout': 'amenity-11', 'Vana': 'amenity-34',
}

export function NvIcon({ name, className = '' }: { name: string; className?: string }) {
  const icon = amenityIcons[name] || 'amenity-13'
  return <i aria-hidden="true" className={`nvicon nvicon-${icon} ${className}`} />
}

export function BasicIcon({ name, className = '' }: { name: 'group' | 'beds' | 'wifi' | 'pets' | 'party' | 'parking'; className?: string }) {
  return <i aria-hidden="true" className={`nvicon nvicon-${name} ${className}`} />
}

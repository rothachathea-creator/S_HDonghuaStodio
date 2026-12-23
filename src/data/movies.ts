export type AccessTier = 'free' | 'vip';

export interface Episode {
  number: number;
  title: string;
  duration: string;
}

export interface Movie {
  id: string;
  title: string;
  fullLabel: string;
  englishSubtitle: string;
  tier: AccessTier;
  genre: string;
  year: number;
  duration: string;
  rating: string;
  posterUrl: string;
  backdropUrl?: string;
  synopsis: string;
  episodes: Episode[];
  featured?: boolean;
}

export const MOVIES: Movie[] = [
  {
    id: 'supreme-warrior',
    title: 'កំពូលអ្នកចម្បាំង',
    fullLabel: 'រឿងភាគ៖ កំពូលអ្នកចម្បាំង',
    englishSubtitle: 'The Supreme Warrior',
    tier: 'free',
    genre: 'សកម្មភាព · បុរាណ',
    year: 2026,
    duration: '45 នាទី',
    rating: '9.1',
    posterUrl: '/src/assets/images/movie_supreme_warrior_1797999490870.jpg',
    backdropUrl: '/src/assets/images/movie_hero_banner_1797999490870.jpg',
    synopsis:
      'អ្នកចម្បាំងក្លាហានម្នាក់ត្រូវក្រោកឈរការពារទឹកដី និងប្រជាជនពីការឈ្លានពាន ដោយពឹងផ្អែកលើវិជ្ជាគុនបុរាណ និងភាពស្មោះត្រង់។',
    featured: true,
    episodes: [
      { number: 1, title: 'ភាគទី ១ — កំណើតវីរបុរស', duration: '44 នាទី' },
      { number: 2, title: 'ភាគទី ២ — ដាវបុរាណ', duration: '46 នាទី' },
      { number: 3, title: 'ភាគទី ៣ — ការប្រយុទ្ធនៅជ្រលងភ្នំ', duration: '48 នាទី' },
      { number: 4, title: 'ភាគទី ៤ — សម្បថអ្នកចម្បាំង', duration: '45 នាទី' },
      { number: 5, title: 'ភាគទី ៥ — ពន្លឺចុងក្រោយ', duration: '50 នាទី' },
      { number: 6, title: 'ភាគទី ៦ — ជ័យជម្នះ', duration: '52 នាទី' },
    ],
  },
  {
    id: 'cross-world',
    title: 'ដំណើរឆ្លងភព',
    fullLabel: 'រឿងភាគ៖ ដំណើរឆ្លងភព',
    englishSubtitle: 'Journey Across Worlds',
    tier: 'vip',
    genre: 'អភិនីហារ · ផ្សងព្រេង',
    year: 2026,
    duration: '50 នាទី',
    rating: '9.4',
    posterUrl: '/src/assets/images/movie_cross_world_1797999492360.jpg',
    synopsis:
      'អ្នកធ្វើដំណើរម្នាក់បានរកឃើញច្រកទ្វារមាសអាថ៌កំបាំងដែលតភ្ជាប់ពិភពបច្ចុប្បន្នទៅកាន់អតីតកាល ហើយត្រូវប្រឈមមុខនឹងជម្រើសដ៏ធំបំផុត។',
    episodes: [
      { number: 1, title: 'ភាគទី ១ — ច្រកទ្វារមាស', duration: '50 នាទី' },
      { number: 2, title: 'ភាគទី ២ — ពិភពមិនស្គាល់', duration: '49 នាទី' },
      { number: 3, title: 'ភាគទី ៣ — សញ្ញាសម្ងាត់', duration: '51 នាទី' },
      { number: 4, title: 'ភាគទី ៤ — ពេលវេលាត្រឡប់ក្រោយ', duration: '53 នាទី' },
      { number: 5, title: 'ភាគទី ៥ — សង្គ្រាមរវាងភព', duration: '55 នាទី' },
    ],
  },
  {
    id: 'secret-shadow',
    title: 'ស្រមោលអាថ៌កំបាំង',
    fullLabel: 'រឿងភាគ៖ ស្រមោលអាថ៌កំបាំង',
    englishSubtitle: 'Shadow of Secrets',
    tier: 'vip',
    genre: 'ស៊ើបអង្កេត · រន្ធត់',
    year: 2026,
    duration: '42 នាទី',
    rating: '8.8',
    posterUrl: '/src/assets/images/movie_secret_shadow_1797999492098.jpg',
    synopsis:
      'អ្នកស៊ើបអង្កេតម្នាក់ដើរតាមដានករណីបាត់ខ្លួនអាថ៌កំបាំងកណ្តាលរាត្រីមានភ្លៀងធ្លាក់នៅទីក្រុង ដែលនាំឱ្យគាត់រកឃើញការពិតដែលលាក់ទុកជាយូរ។',
    episodes: [
      { number: 1, title: 'ភាគទី ១ — រាត្រីមានភ្លៀង', duration: '42 នាទី' },
      { number: 2, title: 'ភាគទី ២ — សាក្សីទីពីរ', duration: '41 នាទី' },
      { number: 3, title: 'ភាគទី ៣ — ផ្លូវងងឹត', duration: '44 នាទី' },
      { number: 4, title: 'ភាគទី ៤ — ការពិតលាក់កំបាំង', duration: '47 នាទី' },
    ],
  },
  {
    id: 'moonlight-love',
    title: 'ស្នេហាក្រោមពន្លឺច័ន្ទ',
    fullLabel: 'រឿងភាគ៖ ស្នេហាក្រោមពន្លឺច័ន្ទ',
    englishSubtitle: 'Moonlight Promise',
    tier: 'free',
    genre: 'មនោសញ្ចេតនា · ជីវិត',
    year: 2025,
    duration: '40 នាទី',
    rating: '8.7',
    posterUrl: '/src/assets/images/movie_moonlight_love_1797999489427.jpg',
    synopsis:
      'រឿងរ៉ាវស្នេហាដ៏កក់ក្តៅរវាងយុវជនពីរនាក់ដែលជួបគ្នានៅមាត់ទន្លេក្រោមពន្លឺព្រះច័ន្ទ ហើយត្រូវជម្នះឧបសគ្គគ្រួសារ និងចម្ងាយផ្លូវ។',
    episodes: [
      { number: 1, title: 'ភាគទី ១ — ជំនួបមាត់ទន្លេ', duration: '40 នាទី' },
      { number: 2, title: 'ភាគទី ២ — សំបុត្រស្នេហ៍', duration: '39 នាទី' },
      { number: 3, title: 'ភាគទី ៣ — រដូវភ្លៀង', duration: '41 នាទី' },
      { number: 4, title: 'ភាគទី ៤ — ពន្លឺច័ន្ទពេញបូណ៌មី', duration: '43 នាទី' },
    ],
  },
  {
    id: 'golden-legend',
    title: 'រឿងព្រេងប្រាសាទមាស',
    fullLabel: 'រឿងភាគ៖ រឿងព្រេងប្រាសាទមាស',
    englishSubtitle: 'Legend of the Golden Temple',
    tier: 'free',
    genre: 'ប្រវត្តិសាស្ត្រ · ផ្សងព្រេង',
    year: 2025,
    duration: '48 នាទី',
    rating: '9.0',
    posterUrl: '/src/assets/images/movie_golden_legend_1797999491874.jpg',
    synopsis:
      'ក្រុមអ្នកស្រាវជ្រាវវ័យក្មេងចេញដំណើរចូលព្រៃជ្រៅដើម្បីស្វែងរកប្រាសាទបុរាណដែលបាត់បង់ និងស្រាយចម្ងល់ពីកំណប់មាសរាប់ពាន់ឆ្នាំ។',
    episodes: [
      { number: 1, title: 'ភាគទី ១ — ផែនទីបុរាណ', duration: '48 នាទី' },
      { number: 2, title: 'ភាគទី ២ — ច្រកចូលព្រៃជ្រៅ', duration: '46 នាទី' },
      { number: 3, title: 'ភាគទី ៣ — សិលាចារឹកអាថ៌កំបាំង', duration: '49 នាទី' },
      { number: 4, title: 'ភាគទី ៤ — ប្រាសាទមាស', duration: '52 នាទី' },
    ],
  },
];

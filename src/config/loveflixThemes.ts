export type LoveflixTheme = 'classic' | 'christmas';

export interface LoveflixVoucher {
  id: string;
  icon: string;
  title: string;
  revealed?: boolean;
  completed?: boolean;
  photo_url?: string;
  completed_at?: string;
}

export const VOUCHER_PRESETS: { icon: string; title: string }[] = [
  { icon: '🍷', title: 'Vale por una cena romántica inolvidable' },
  { icon: '✈️', title: 'Vale por una escapada o viaje juntos' },
  { icon: '🎬', title: 'Vale por una noche de películas y abrazos' },
  { icon: '🌅', title: 'Vale por ver un atardecer juntos sin celular' },
  { icon: '💆‍♂️', title: 'Vale por un día de masaje y consentimiento total' },
  { icon: '🍳', title: 'Vale por un desayuno sorpresa en la cama' },
  { icon: '💃', title: 'Vale por una noche de baile y copas' },
  { icon: '🎁', title: 'Vale por una cita sorpresa secreta' },
];

export const createDefaultVouchers = (): LoveflixVoucher[] => [
  { id: 'v1', icon: '🍷', title: 'Vale por una cena romántica inolvidable', revealed: false, completed: false },
  { id: 'v2', icon: '✈️', title: 'Vale por una escapada o viaje juntos', revealed: false, completed: false },
  { id: 'v3', icon: '🎬', title: 'Vale por una noche de películas y abrazos', revealed: false, completed: false },
];

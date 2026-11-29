import { Image } from 'expo-image';
import type { ComponentProps } from 'react';

import type { verynextProfile } from '@/lib/verynext';

const PHOTOS = {
  studio: require('../../assets/verynext/studio.webp'),
  vinyl: require('../../assets/verynext/vinyl.webp'),
  club: require('../../assets/verynext/club.webp'),
  van: require('../../assets/verynext/van.webp'),
  video: require('../../assets/verynext/video.webp'),
  'home-studio': require('../../assets/verynext/home-studio.webp'),
};

export function GoalPhoto({ photo, style }: {
  photo: ReturnType<typeof verynextProfile>['goal']['photo'];
  style: ComponentProps<typeof Image>['style'];
}) {
  // Decorative: surrounding text explains the goal and labels the image.
  return <Image source={PHOTOS[photo]} style={style} accessible={false} />;
}

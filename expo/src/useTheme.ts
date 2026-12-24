import { useCauce } from './store/CauceProvider';
import { useResolvedPalette } from './theme';

export function useTheme() {
  const { appearance } = useCauce();
  return useResolvedPalette(appearance);
}

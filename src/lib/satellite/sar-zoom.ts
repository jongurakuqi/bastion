/** SAR appears only after the map is zoomed in. Farther views keep the Bastion map. */

export const SAR_ZOOM = 9;

export function sarZoomActive(zoom: number): boolean {
  return zoom >= SAR_ZOOM;
}

// Add only optimized images to public/gallery; see GALLERY.md.
export type GalleryPhoto = { id: string; width: number; height: number; color: [number, number, number] };

export const galleryPhotos: readonly GalleryPhoto[] = [
  {
    "id": "memory-01",
    "width": 2048,
    "height": 1205,
    "color": [
      75,
      170,
      220
    ]
  },
  {
    "id": "memory-02",
    "width": 1920,
    "height": 1080,
    "color": [
      231,
      111,
      47
    ]
  },
  {
    "id": "memory-03",
    "width": 2048,
    "height": 1280,
    "color": [
      82,
      134,
      240
    ]
  },
  {
    "id": "memory-04",
    "width": 1920,
    "height": 1080,
    "color": [
      225,
      153,
      66
    ]
  },
  {
    "id": "memory-05",
    "width": 1918,
    "height": 1140,
    "color": [
      78,
      128,
      211
    ]
  },
  {
    "id": "memory-06",
    "width": 1771,
    "height": 1394,
    "color": [
      222,
      95,
      45
    ]
  },
  {
    "id": "memory-07",
    "width": 2048,
    "height": 1138,
    "color": [
      224,
      95,
      38
    ]
  },
  {
    "id": "memory-08",
    "width": 1748,
    "height": 1033,
    "color": [
      216,
      114,
      66
    ]
  },
  {
    "id": "memory-09",
    "width": 2048,
    "height": 1152,
    "color": [
      219,
      124,
      69
    ]
  },
  {
    "id": "memory-10",
    "width": 2048,
    "height": 1152,
    "color": [
      219,
      132,
      75
    ]
  }
];

export function galleryAsset(photo: GalleryPhoto, variant: "thumb" | "display" | "full"): string {
  return `gallery/${photo.id}-${variant}.webp`;
}

// Realistic portraits for the Names & faces drill, packed into one image (public/faces.jpg).
// They are AI-generated people who do not exist, cut from the sample images of the
// Synthetic Faces High Quality (SFHQ) dataset by David Beniaguev (MIT licence):
// https://github.com/SelfishGene/SFHQ-dataset

export const FACE_ATLAS = {
  src: 'faces.jpg',
  cols: 14,
  rows: 14,
}

/** One letter per face: f = woman, m = man, x = could read either way (gets a unisex name). */
export const FACE_TAGS = 'ffmfffmmfmmfmmfmfxmmffffmmmmmmmmmmmxmmmfmmmmmmmmmmmmmmmfmfffmmfmmffmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmfmmmffmmmxmmmmmmmxmxmfxmffmfffffffffffmmffmffmmmmfmmmmmffmmmmmmmmmmmfffmfmxmfffmfffmfmmfffffff'

export const FACE_COUNT = FACE_TAGS.length

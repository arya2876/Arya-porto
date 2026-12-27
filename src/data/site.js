import { playlist } from './playlist.js';
import { projectMedia } from './projectMedia.js';
import { gallery, portrait, texts } from './story.js';
import { tools } from './tools.js';

/**
 * Isi bawaan semua yang bisa diganti di dashboard admin. api/site.js menimpanya dengan
 * yang tersimpan; situs memakai yang bawaan ini hanya kalau API-nya tidak menjawab.
 */
export const site = {
  texts,
  portrait,
  gallery,
  card: { front: '', back: '' }, // gambar kartu lanyard; kosong = gambar di model 3D-nya
  tools,
  playlist,
  radio: { voice: { en: '/audio/radio-en', id: '/audio/radio-id' } },
  projectMedia,
  sounds: {}, // nama bunyi -> berkas penggantinya
  preview: '', // gambar pratinjau link; kosong = /images/og.jpg
};

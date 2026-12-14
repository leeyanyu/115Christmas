// 請只放入已同意公開的照片。此專案獨立於聖誕森林。
const FOLDER_ID = 'YOUR_FOLDER_ID';

function listPhotos_() {
  const files = DriveApp.getFolderById(FOLDER_ID).getFiles();
  const photos = [];
  while (files.hasNext()) {
    const file = files.next();
    if (file.isTrashed() || !/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.getMimeType())) continue;
    const key = Utilities.base64EncodeWebSafe(Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256, file.getId() + ':' + file.getLastUpdated().getTime()
    )).replace(/=+$/, '');
    photos.push({ key, file, created: file.getDateCreated().getTime() });
  }
  return photos.sort((a, b) => b.created - a.created || a.key.localeCompare(b.key));
}

function preview_(file) {
  const response = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' +
    encodeURIComponent(file.getId()) + '?fields=thumbnailLink&supportsAllDrives=true', {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }
    });
  const link = JSON.parse(response.getContentText()).thumbnailLink;
  if (!link || !/^https:\/\/[\w.-]+\.googleusercontent\.com\//.test(link)) return null;
  const preview = UrlFetchApp.fetch(link.replace(/=s\d+$/, '=s1440'), { muteHttpExceptions: true });
  if (preview.getResponseCode() !== 200) return null;
  const blob = preview.getBlob();
  if (!/^image\/(jpeg|png|webp)$/.test(blob.getContentType())) return null;
  return { type: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

function setupGallery() {
  const photos = listPhotos_();
  console.log('可公開照片數量：' + photos.length);
  if (photos.length && !preview_(photos[0].file)) throw new Error('尚無預覽圖，請稍後重試。');
}

function doGet(e) {
  const photos = listPhotos_();
  const key = e && e.parameter && e.parameter.photo;
  const match = key && photos.find(p => p.key === key);
  const result = key ? (match && preview_(match.file)) || null :
    { service: 'gj-gallery-v1', photos: photos.map(p => p.key) };
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

export function downloadFile(content: string, mediaType: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mediaType }));
  const link = document.createElement("a");
  try {
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    // Let the browser start consuming the download before releasing its URL.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

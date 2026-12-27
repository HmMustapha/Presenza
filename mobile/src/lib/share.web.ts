export async function shareText(message: string): Promise<string | null> {
  if (navigator.share) {
    // Rejects when the user closes the share sheet, which is not an error.
    await navigator.share({ text: message }).catch(() => {});
    return null;
  }
  await navigator.clipboard.writeText(message);
  return 'Historique copié. Vous pouvez le coller dans un message.';
}

export async function shareCsv(filename: string, content: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

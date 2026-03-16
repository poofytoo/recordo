import React, { useState, useRef, useEffect } from 'react';
import cx from 'classnames';
import type { Route } from '@shared/types';
import './RecordingPreviewPage.css';

interface RecordingPreviewPageProps {
  onNavigate: (route: Route) => void;
  onUnsavedChange?: (unsaved: boolean) => void;
}

export function RecordingPreviewPage({ onNavigate, onUnsavedChange }: RecordingPreviewPageProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [savingLocal, setSavingLocal] = useState(false);
  const [savingDrive, setSavingDrive] = useState(false);
  const [savedLocally, setSavedLocally] = useState(false);
  const [savedToGoogleDrive, setSavedToGoogleDrive] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastRecordingId, setLastRecordingId] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const url = (window as unknown as { __previewBlobUrl?: string }).__previewBlobUrl;
    if (url) setBlobUrl(url);
  }, []);

  useEffect(() => {
    if (!onUnsavedChange) return;
    const hasRecording = !!blobUrl;
    const unsaved = hasRecording && !savedLocally && !savedToGoogleDrive;
    onUnsavedChange(unsaved);
  }, [blobUrl, savedLocally, savedToGoogleDrive, onUnsavedChange]);

  const handleSaveLocally = async () => {
    const blob = (window as unknown as { __previewBlob?: Blob }).__previewBlob;
    if (!blob || savingLocal || savingDrive) return;
    setSaveError(null);
    setSavingLocal(true);
    try {
      const buffer = await blob.arrayBuffer();
      const id = await window.api.recordings.saveBlob(buffer);
      setLastRecordingId(id);
      setSavedLocally(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSavingLocal(false);
    }
  };

  const handleSaveToGoogleDrive = async () => {
    const blob = (window as unknown as { __previewBlob?: Blob }).__previewBlob;
    if (!blob || savingLocal || savingDrive || !savedLocally) return;
    setSaveError(null);
    setSavingDrive(true);
    try {
      const buffer = await blob.arrayBuffer();
      const { fileId } = await window.api.recordings.uploadToGoogleDrive(buffer);
      if (lastRecordingId) {
        await window.api.recordings.setDriveFileId(lastRecordingId, fileId);
      }
      setSavedToGoogleDrive(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setSavingDrive(false);
    }
  };

  return (
    <div className="preview-page">
      <h2>Recording preview</h2>
      {blobUrl && (
        <>
          <div className="preview-page-video-wrap">
            <video ref={videoRef} src={blobUrl} controls className="preview-page-video" />
          </div>
          {saveError && <p className="preview-page-error">{saveError}</p>}
          <div className="preview-page-actions">
            <button
              type="button"
              className={cx('preview-page-btn', 'preview-page-btn-save', { saved: savedLocally })}
              onClick={handleSaveLocally}
              disabled={savingLocal || savedLocally}
              title={savedLocally ? 'Saved to local folder' : 'Save to local folder'}
            >
              {savedLocally ? '✓ Saved locally' : savingLocal ? 'Saving…' : 'Save to local folder'}
            </button>
            <button
              type="button"
              className={cx('preview-page-btn', 'preview-page-btn-drive', { saved: savedToGoogleDrive })}
              onClick={handleSaveToGoogleDrive}
              disabled={savingDrive || savedToGoogleDrive || !savedLocally}
              title={
                !savedLocally
                  ? 'Save to your computer first to enable Google Drive upload'
                  : savedToGoogleDrive
                    ? 'Saved to Google Drive'
                    : 'Upload (save to Google Drive)'
              }
            >
              {savedToGoogleDrive ? '✓ Saved to Google Drive' : savingDrive ? 'Uploading…' : 'Save to Google Drive'}
            </button>
            <button type="button" className="preview-page-btn preview-page-btn-secondary" onClick={() => onNavigate('home')}>
              Record Again
            </button>
          </div>
          <p className="preview-page-note">
            Note: To upload to Google Drive, you must first save the recording to your computer.
          </p>
        </>
      )}
      {!blobUrl && <p className="preview-page-empty">No recording to preview.</p>}
    </div>
  );
}

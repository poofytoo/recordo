import React, { useEffect, useRef, useState } from 'react';
import cx from 'classnames';
import type { RecordingMetadata } from '@shared/types';
import type { DriveFileEntry } from '../lib/api';
import './Recordings.css';

function RecordingThumbnail({ id }: { id: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let cancelled = false;
    window.api.recordings.getUrl(id).then((u) => {
      if (!cancelled && u) setUrl(u);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!url) return;
    const video = videoRef.current;
    if (!video) return;

    const seekToStart = () => {
      if (video.readyState < 1) return;
      video.currentTime = 0;
    };

    const onSeeked = () => {
      video.play().then(() => {
        video.pause();
      }).catch(() => {});
    };

    video.addEventListener('loadeddata', seekToStart);
    video.addEventListener('canplay', seekToStart);
    video.addEventListener('seeked', onSeeked);

    if (video.readyState >= 2) {
      video.currentTime = 0;
    } else {
      seekToStart();
    }

    return () => {
      video.removeEventListener('loadeddata', seekToStart);
      video.removeEventListener('canplay', seekToStart);
      video.removeEventListener('seeked', onSeeked);
    };
  }, [url]);

  if (!url) {
    return (
      <div className="recordings-thumb-wrap">
        <div className="recordings-thumb-placeholder" />
      </div>
    );
  }
  return (
    <div className="recordings-thumb-wrap">
      <video
        ref={videoRef}
        src={url}
        preload="auto"
        muted
        playsInline
        className="recordings-thumb recordings-thumb-video"
      />
    </div>
  );
}

function DriveThumbnail({ thumbnailLink }: { thumbnailLink: string | null | undefined }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!thumbnailLink);

  useEffect(() => {
    if (!thumbnailLink) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    window.api.recordings.getDriveThumbnail(thumbnailLink).then((url) => {
      if (!cancelled) {
        setDataUrl(url ?? null);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [thumbnailLink]);

  if (!thumbnailLink || loading || !dataUrl) {
    return (
      <div className="recordings-thumb-wrap">
        <div className="recordings-thumb-placeholder" />
      </div>
    );
  }
  return (
    <div className="recordings-thumb-wrap">
      <img src={dataUrl} alt="" className="recordings-thumb recordings-thumb-img" />
    </div>
  );
}

function RecordingPreviewPlayer({ url, id }: { url: string; id: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return;
    const play = () => {
      video.play().catch(() => {});
    };
    const onCanPlay = () => play();
    const onLoadedData = () => play();
    if (video.readyState >= 2) {
      play();
    } else {
      video.addEventListener('canplay', onCanPlay, { once: true });
      video.addEventListener('loadeddata', onLoadedData, { once: true });
      return () => {
        video.removeEventListener('canplay', onCanPlay);
        video.removeEventListener('loadeddata', onLoadedData);
      };
    }
  }, [url, id]);

  return (
    <div className="recordings-preview">
      <video
        ref={videoRef}
        key={id}
        src={url}
        controls
        autoPlay
        playsInline
        muted
      />
    </div>
  );
}

type RecordingsTab = 'local' | 'drive';

const RECORDINGS_TAB_STORAGE_KEY = 'recordings-tab';

function getStoredRecordingsTab(): RecordingsTab {
  try {
    const s = localStorage.getItem(RECORDINGS_TAB_STORAGE_KEY);
    if (s === 'local' || s === 'drive') return s;
  } catch {
    // ignore
  }
  return 'local';
}

type DriveItem =
  | { type: 'linked'; rec: RecordingMetadata; file: DriveFileEntry }
  | { type: 'drive-only'; file: DriveFileEntry };

export function Recordings() {
  const [list, setList] = useState<RecordingMetadata[]>([]);
  const [driveFiles, setDriveFiles] = useState<DriveFileEntry[]>([]);
  const [tab, setTab] = useState<RecordingsTab>(getStoredRecordingsTab);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [driveSyncing, setDriveSyncing] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(RECORDINGS_TAB_STORAGE_KEY, tab);
    } catch {
      // ignore
    }
  }, [tab]);

  const refreshList = () => window.api.recordings.list().then(setList);
  const refreshDriveFiles = () => window.api.recordings.listDriveFiles().then(setDriveFiles);

  const handleSyncDrive = async () => {
    setDriveSyncing(true);
    try {
      await Promise.all([refreshList(), refreshDriveFiles()]);
    } finally {
      setDriveSyncing(false);
    }
  };

  useEffect(() => {
    refreshList();
  }, []);

  useEffect(() => {
    if (tab === 'drive') refreshDriveFiles();
  }, [tab]);

  useEffect(() => {
    const unsub = window.api.recordings.onSaved(() => {
      refreshList();
      if (tab === 'drive') refreshDriveFiles();
    });
    return unsub;
  }, [tab]);

  const byNewest = (a: RecordingMetadata, b: RecordingMetadata) => b.createdAt - a.createdAt;
  const localList = list.filter((rec) => rec.filePath).sort(byNewest);

  // Merge Drive API list with local metadata: each Drive file is either linked to a rec or drive-only
  const driveList: DriveItem[] = driveFiles.map((file) => {
    const rec = list.find((r) => r.driveFileId === file.id);
    if (rec) return { type: 'linked' as const, rec, file };
    return { type: 'drive-only' as const, file };
  }).sort((a, b) => {
    const timeA = a.type === 'linked' ? a.rec.createdAt : new Date(a.file.modifiedTime).getTime();
    const timeB = b.type === 'linked' ? b.rec.createdAt : new Date(b.file.modifiedTime).getTime();
    return timeB - timeA;
  });

  const handlePlay = async (id: string) => {
    const pathOrUrl = await window.api.recordings.getUrl(id);
    if (pathOrUrl) {
      setVideoUrl(pathOrUrl);
      setPlayingId(id);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this recording? This will remove it locally and from Google Drive. This cannot be undone.')) return;
    await window.api.recordings.deleteRecording(id);
    if (playingId === id) {
      setPlayingId(null);
      setVideoUrl(null);
    }
    refreshList();
    refreshDriveFiles();
  };

  const handleDeleteDriveOnly = async (driveFileId: string) => {
    if (!window.confirm('Delete this file from Google Drive? This cannot be undone.')) return;
    await window.api.recordings.deleteDriveFile(driveFileId);
    refreshDriveFiles();
    refreshList();
  };

  const handleOpenInFinder = (id: string) => {
    window.api.recordings.openInFinder(id);
  };

  const handleOpenInGoogleDrive = (driveFileId: string) => {
    window.api.openExternal(`https://drive.google.com/file/d/${encodeURIComponent(driveFileId)}/view`);
  };

  const formatDate = (ts: number) => {
    return new Date(ts).toLocaleString();
  };

  const formatDriveDate = (iso: string) => {
    return new Date(iso).toLocaleString();
  };

  const renderList = (items: RecordingMetadata[], tabKind: RecordingsTab) => (
    <ul className="recordings-list">
      {items.map((rec) => (
        <li key={rec.id} className="recordings-item-wrapper">
          <div className="recordings-item">
            {rec.filePath ? <RecordingThumbnail id={rec.id} /> : <div className="recordings-thumb-wrap"><div className="recordings-thumb-placeholder" /></div>}
            <div className="recordings-item-info">
              <div className="recordings-item-name">{rec.fileName}</div>
              <div className="recordings-item-date">{formatDate(rec.createdAt)}</div>
            </div>
            <div className="recordings-item-actions">
              {rec.filePath && (
                <button type="button" className="recordings-play-btn" onClick={() => handlePlay(rec.id)}>
                  Play
                </button>
              )}
              {tabKind === 'local' && rec.filePath && (
                <button type="button" className="recordings-open-btn" onClick={() => handleOpenInFinder(rec.id)}>
                  Open in Finder
                </button>
              )}
              {tabKind === 'drive' && rec.driveFileId && (
                <button type="button" className="recordings-open-btn" onClick={() => handleOpenInGoogleDrive(rec.driveFileId!)}>
                  Open in Google Drive
                </button>
              )}
              <button type="button" className="recordings-delete-btn" onClick={() => handleDelete(rec.id)}>
                Delete
              </button>
            </div>
          </div>
          {playingId === rec.id && videoUrl && rec.filePath && (
            <RecordingPreviewPlayer url={videoUrl} id={rec.id} />
          )}
        </li>
      ))}
    </ul>
  );

  const renderDriveList = (items: DriveItem[]) => (
    <ul className="recordings-list">
      {items.map((item) => {
        if (item.type === 'linked') {
          const { rec, file } = item;
          return (
            <li key={`linked-${rec.id}`} className="recordings-item-wrapper">
              <div className="recordings-item">
                {rec.filePath ? (
                  <RecordingThumbnail id={rec.id} />
                ) : (
                  <DriveThumbnail thumbnailLink={file?.thumbnailLink} />
                )}
                <div className="recordings-item-info">
                  <div className="recordings-item-name">{rec.fileName}</div>
                  <div className="recordings-item-date">{formatDate(rec.createdAt)}</div>
                </div>
                <div className="recordings-item-actions">
                  {rec.filePath && (
                    <button type="button" className="recordings-play-btn" onClick={() => handlePlay(rec.id)}>
                      Play
                    </button>
                  )}
                  {rec.driveFileId && (
                    <button type="button" className="recordings-open-btn" onClick={() => handleOpenInGoogleDrive(rec.driveFileId!)}>
                      Open in Google Drive
                    </button>
                  )}
                  <button type="button" className="recordings-delete-btn" onClick={() => handleDelete(rec.id)}>
                    Delete
                  </button>
                </div>
              </div>
              {playingId === rec.id && videoUrl && rec.filePath && (
                <RecordingPreviewPlayer url={videoUrl} id={rec.id} />
              )}
            </li>
          );
        }
        const file = item.file;
        return (
          <li key={`drive-${file.id}`} className="recordings-item-wrapper">
            <div className="recordings-item">
              <DriveThumbnail thumbnailLink={file.thumbnailLink} />
              <div className="recordings-item-info">
                <div className="recordings-item-name">{file.name}</div>
                <div className="recordings-item-date">{formatDriveDate(file.modifiedTime)}</div>
              </div>
              <div className="recordings-item-actions">
                <button type="button" className="recordings-open-btn" onClick={() => handleOpenInGoogleDrive(file.id)}>
                  Open in Google Drive
                </button>
                <button type="button" className="recordings-delete-btn" onClick={() => handleDeleteDriveOnly(file.id)}>
                  Delete
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );

  const emptyLocal = localList.length === 0;
  const emptyDrive = driveList.length === 0;
  const emptyMessage = tab === 'local'
    ? 'No local recordings yet. Save a recording to your local folder from the preview.'
    : 'No recordings on Google Drive yet. Save a recording to Google Drive from the preview.';

  return (
    <div className="recordings-page">
      <h2>Recordings</h2>
      <div className="recordings-tabs-row">
        <div className="recordings-tabs">
          <button
            type="button"
            className={cx('recordings-tab', { active: tab === 'local' })}
            onClick={() => setTab('local')}
          >
            Local
          </button>
          <button
            type="button"
            className={cx('recordings-tab', { active: tab === 'drive' })}
            onClick={() => setTab('drive')}
          >
            Google Drive
          </button>
        </div>
        {tab === 'drive' && (
          <button
            type="button"
            className="recordings-sync-btn"
            onClick={handleSyncDrive}
            disabled={driveSyncing}
          >
            {driveSyncing ? 'Syncing…' : 'Sync'}
          </button>
        )}
      </div>
      {tab === 'local' && (emptyLocal ? <p className="recordings-empty">{emptyMessage}</p> : renderList(localList, 'local'))}
      {tab === 'drive' && (emptyDrive ? <p className="recordings-empty">{emptyMessage}</p> : renderDriveList(driveList))}
    </div>
  );
}

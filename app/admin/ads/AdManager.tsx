'use client'

import { useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {
  ConfirmDialog,
  Empty,
  ErrorNote,
  Field,
  Meter,
  Modal,
  Section,
  Segmented,
  Switch,
  btnPrimary,
  btnSecondary,
  fmtMb,
  inputCls,
  linkAction,
  linkDanger,
  useToast,
} from '@/components/ui'
import SizeGuide from './SizeGuide'

interface Ad {
  id: string
  file_url: string
  file_type: 'image' | 'video'
  duration_seconds: number
  display_order: number
  is_active: boolean
  file_size_bytes: number
  original_name: string | null
  branch_id: string | null
}

interface BranchOption {
  id: string
  name: string
}

interface Props {
  initialAds: Ad[]
  branches: BranchOption[]
  storageMb: { used: number; limit: number }
}

type TypeFilter = 'all' | 'image' | 'video'

const ALLOWED_MIME = 'image/jpeg,image/jpg,image/png,image/webp,image/gif,video/mp4,video/webm'

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const adName = (ad: Ad) => ad.original_name ?? ad.file_url.split('/').pop() ?? 'Untitled ad'

export default function AdManager({ initialAds, branches, storageMb }: Props) {
  const { toast } = useToast()
  const [ads, setAds] = useState<Ad[]>(initialAds)
  const [usedMb, setUsedMb] = useState(storageMb.used)
  const [selectedBranch, setSelectedBranch] = useState<string>('')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [duration, setDuration] = useState(10)
  const fileRef = useRef<HTMLInputElement>(null)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingValue, setEditingValue] = useState(10)
  const [previewAd, setPreviewAd] = useState<Ad | null>(null)
  const [deleting, setDeleting] = useState<Ad | null>(null)

  const scopeFiltered = ads.filter((a) => (selectedBranch ? a.branch_id === selectedBranch : a.branch_id === null))
  const displayedAds = typeFilter === 'all' ? scopeFiltered : scopeFiltered.filter((a) => a.file_type === typeFilter)
  const imageCount = scopeFiltered.filter((a) => a.file_type === 'image').length
  const videoCount = scopeFiltered.filter((a) => a.file_type === 'video').length
  const scopeName = selectedBranch ? (branches.find((b) => b.id === selectedBranch)?.name ?? 'this branch') : 'every branch'

  async function handleUpload(file: File) {
    setUploading(true)
    setUploadError('')
    setUploadProgress('Getting ready…')

    try {
      const urlRes = await fetch('/api/ads/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, content_type: file.type, file_size_bytes: file.size }),
      })
      const urlData = await urlRes.json().catch(() => ({}))
      if (!urlRes.ok) {
        setUploadError(urlData.error ?? 'We could not start the upload. Try again.')
        return
      }

      setUploadProgress('Uploading your file…')
      const uploadRes = await fetch(urlData.upload_url, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type },
      })
      if (!uploadRes.ok) {
        setUploadError('The file could not be uploaded. Try again.')
        return
      }

      setUploadProgress('Saving…')
      const fileType = file.type.startsWith('video/') ? 'video' : 'image'
      const metaRes = await fetch('/api/ads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: urlData.key,
          file_type: fileType,
          duration_seconds: duration,
          original_name: file.name,
          file_size_bytes: file.size,
          branch_id: selectedBranch || null,
        }),
      })
      const metaData = await metaRes.json().catch(() => ({}))
      if (!metaRes.ok) {
        setUploadError(metaData.error ?? 'The ad was uploaded but not saved. Try again.')
        return
      }

      setAds((prev) => [...prev, metaData])
      setUsedMb((u) => u + file.size / (1024 * 1024))
      toast('Ad uploaded')
    } catch {
      setUploadError('Could not reach the server. Check your internet connection and try again.')
    } finally {
      setUploading(false)
      setUploadProgress('')
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function setActive(id: string, next: boolean) {
    const res = await fetch(`/api/ads/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: next }),
    })
    if (res.ok) {
      setAds((prev) => prev.map((a) => (a.id === id ? { ...a, is_active: next } : a)))
    } else {
      toast('That change was not saved. Try again.', 'error')
    }
  }

  async function deleteAd(ad: Ad) {
    const res = await fetch(`/api/ads/${ad.id}`, { method: 'DELETE' })
    if (!res.ok) throw new Error('The ad was not deleted. Try again.')
    setAds((prev) => prev.filter((a) => a.id !== ad.id))
    setUsedMb((u) => Math.max(0, u - ad.file_size_bytes / (1024 * 1024)))
    toast('Ad deleted')
  }

  async function commitDuration(id: string) {
    const value = Math.max(1, Math.min(300, editingValue || 1))
    setEditingId(null)
    const res = await fetch(`/api/ads/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ duration_seconds: value }),
    })
    if (res.ok) {
      setAds((prev) => prev.map((a) => (a.id === id ? { ...a, duration_seconds: value } : a)))
      toast('Time on screen updated')
    } else {
      toast('The time was not changed. Try again.', 'error')
    }
  }

  const thumb = (ad: Ad) => (
    <button
      type="button"
      onClick={() => setPreviewAd(ad)}
      aria-label={`Preview ${adName(ad)}`}
      className="block h-16 w-28 shrink-0 overflow-hidden rounded-md border-2 border-ink/20 bg-ink/5 outline-none focus-visible:ring-4 focus-visible:ring-led/60"
    >
      {ad.file_type === 'image' ? (
        <Image src={ad.file_url} alt="" width={112} height={64} unoptimized className="h-full w-full object-cover" />
      ) : (
        <span className="grid h-full w-full place-items-center text-base font-bold text-ink/75">Video</span>
      )}
    </button>
  )

  const durationControl = (ad: Ad) =>
    editingId === ad.id ? (
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          aria-label="Seconds on screen"
          value={editingValue}
          min={1}
          max={300}
          autoFocus
          onChange={(e) => setEditingValue(Number(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitDuration(ad.id)
            if (e.key === 'Escape') setEditingId(null)
          }}
          className={`${inputCls} h-10 w-24 text-right text-lg`}
        />
        <button type="button" onClick={() => commitDuration(ad.id)} className={linkAction}>
          Save
        </button>
        <button type="button" onClick={() => setEditingId(null)} className={linkAction}>
          Cancel
        </button>
      </div>
    ) : (
      <button
        type="button"
        onClick={() => {
          setEditingId(ad.id)
          setEditingValue(ad.duration_seconds)
        }}
        aria-label={`Change time on screen for ${adName(ad)}`}
        className="rounded-md text-lg font-semibold tabular-nums underline decoration-2 underline-offset-4 outline-none hover:decoration-led focus-visible:ring-4 focus-visible:ring-led/60"
      >
        {ad.duration_seconds} seconds
      </button>
    )

  return (
    <div className="space-y-12">
      <section aria-label="Space for ads" className="rounded-xl border-2 border-ink bg-white p-6">
        <p className="text-lg">
          <strong className="text-2xl font-extrabold tabular-nums">{fmtMb(usedMb)}</strong> of {fmtMb(storageMb.limit)} used
        </p>
        <div className="mt-3">
          <Meter used={usedMb} limit={storageMb.limit} wide label="Space for ads used" />
        </div>
      </section>

      <Section
        title="Add an ad"
        description="Pictures and videos play on your TV screens between the rates."
      >
        <div className="rounded-xl border-2 border-ink bg-white p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Show this ad at" hint="Choose a branch to show it only there.">
              <select value={selectedBranch} onChange={(e) => setSelectedBranch(e.target.value)} className={inputCls}>
                <option value="">Every branch</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="How long it stays on screen (seconds)" hint="Between 1 and 300 seconds.">
              <input
                type="number"
                value={duration}
                onChange={(e) => setDuration(Math.max(1, Number(e.target.value)))}
                min={1}
                max={300}
                className={inputCls}
              />
            </Field>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              const f = e.dataTransfer.files?.[0]
              if (f && !uploading) handleUpload(f)
            }}
            className={`mt-6 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
              dragging ? 'border-ink bg-led/15' : 'border-ink/40'
            }`}
          >
            <input
              ref={fileRef}
              id="ad-file"
              type="file"
              accept={ALLOWED_MIME}
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) handleUpload(f)
              }}
            />
            <label
              htmlFor="ad-file"
              className={`${btnPrimary} cursor-pointer has-[:focus-visible]:ring-4 ${uploading ? 'pointer-events-none opacity-45' : ''}`}
            >
              {uploading ? 'Uploading…' : 'Choose a file'}
            </label>
            <p className="mt-4 text-base text-ink/80">
              or drop it here. It will show at <strong>{scopeName}</strong>.
            </p>
            <p className="mt-1 text-sm text-ink/75">JPEG, PNG, WebP, GIF, MP4 or WebM. Up to 100 MB.</p>
            <p aria-live="polite" className="mt-3 min-h-6 text-base font-bold">
              {uploadProgress}
            </p>
          </div>

          {uploadError && (
            <div className="mt-4">
              <ErrorNote>{uploadError}</ErrorNote>
            </div>
          )}

          <SizeGuide />
          <p className="mt-5 text-base text-ink/80">
            To choose which ads play on one screen, open{' '}
            <Link href="/admin/branches" className="font-bold underline decoration-2 underline-offset-4 hover:decoration-led">
              Branches
            </Link>
            , pick a branch, and open the screen.
          </p>
        </div>
      </Section>

      <Section title={`Ads at ${scopeName}`}>
        {scopeFiltered.length > 0 && (
          <div className="mb-5">
            <Segmented
              label="Type of ad"
              value={typeFilter}
              onChange={setTypeFilter}
              options={[
                { value: 'all', label: 'All', count: scopeFiltered.length },
                { value: 'image', label: 'Pictures', count: imageCount },
                { value: 'video', label: 'Videos', count: videoCount },
              ]}
            />
          </div>
        )}

        {displayedAds.length === 0 ? (
          <Empty title="You have no ads here yet">Choose a picture or video above to add your first one.</Empty>
        ) : (
          <ul className="border-t-[3px] border-ink">
            {displayedAds.map((ad) => (
              <li key={ad.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b-2 border-ink/10 py-5">
                {thumb(ad)}
                <div className="min-w-0 flex-1 basis-48">
                  <p className="break-words text-lg font-bold">{adName(ad)}</p>
                  <p className="text-base text-ink/75">
                    {ad.file_type === 'image' ? 'Picture' : 'Video'} · {formatBytes(ad.file_size_bytes)}
                  </p>
                </div>
                {durationControl(ad)}
                <Switch
                  checked={ad.is_active}
                  onChange={(next) => setActive(ad.id, next)}
                  label={`Show ${adName(ad)} on TV`}
                  onText="Shown"
                  offText="Hidden"
                />
                <button type="button" onClick={() => setDeleting(ad)} className={linkDanger}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Modal
        open={previewAd !== null}
        onClose={() => setPreviewAd(null)}
        title={previewAd ? adName(previewAd) : 'Preview'}
        wide
        footer={
          <button type="button" onClick={() => setPreviewAd(null)} className={btnSecondary}>
            Close
          </button>
        }
      >
        {previewAd &&
          (previewAd.file_type === 'video' ? (
            <video src={previewAd.file_url} autoPlay controls className="mx-auto max-h-[60dvh] max-w-full rounded-lg" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewAd.file_url} alt={adName(previewAd)} className="mx-auto max-h-[60dvh] max-w-full rounded-lg object-contain" />
          ))}
        {previewAd && (
          <p className="mt-4 text-base text-ink/80">
            {previewAd.file_type === 'image' ? 'Picture' : 'Video'} · {previewAd.duration_seconds} seconds ·{' '}
            {formatBytes(previewAd.file_size_bytes)}
          </p>
        )}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`Delete “${deleting ? adName(deleting) : ''}”?`}
        confirmLabel="Delete ad"
        busyLabel="Deleting…"
        destructive
        onConfirm={async () => {
          if (deleting) await deleteAd(deleting)
        }}
      >
        <p>It will stop playing on your TV screens. This cannot be undone.</p>
      </ConfirmDialog>
    </div>
  )
}

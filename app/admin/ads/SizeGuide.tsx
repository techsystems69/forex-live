// Sizes follow the layout in app/live/LiveDisplay.tsx on a Full HD (1920 × 1080) screen.
// Update them if the header, ticker or column widths there change.
const SIZES = [
  { screen: 'Ads only (full screen)', best: '1920 × 1080', sharp: '3840 × 2160' },
  { screen: 'Standard (ads beside rates)', best: '690 × 886', sharp: '1380 × 1772' },
  { screen: 'Wide rates (narrow ads)', best: '480 × 886', sharp: '960 × 1772' },
  { screen: 'Upright TV, ads only (full screen)', best: '1080 × 1920', sharp: '2160 × 3840' },
  { screen: 'Upright TV, standard (ads below rates)', best: '1080 × 580', sharp: '2160 × 1160' },
  { screen: 'Upright TV, tall rates (short ads)', best: '1080 × 416', sharp: '2160 × 832' },
]

/** The picture and video sizes that fill each screen layout without bars or cropping. */
export default function SizeGuide() {
  return (
    <div className="mt-6">
      <h3 className="text-lg font-extrabold">Best sizes for 32, 43 and 55 inch TVs</h3>
      <p className="mt-1 text-base text-ink/80">
        All three have the same shape, so one set of sizes works for them. Sizes are width × height in pixels.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-base">
          <thead>
            <tr className="border-b-[3px] border-ink">
              <th scope="col" className="py-2 pr-4 font-bold">Screen layout</th>
              <th scope="col" className="py-2 pr-4 font-bold">Best size</th>
              <th scope="col" className="py-2 font-bold">Sharper pictures on 4K TVs</th>
            </tr>
          </thead>
          <tbody>
            {SIZES.map((row) => (
              <tr key={row.screen} className="border-b-2 border-ink/10">
                <th scope="row" className="py-2 pr-4 font-semibold">{row.screen}</th>
                <td className="whitespace-nowrap py-2 pr-4 font-bold tabular-nums">{row.best}</td>
                <td className="whitespace-nowrap py-2 tabular-nums">{row.sharp}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-base text-ink/80">
        <li>Pictures: JPEG, PNG or WebP.</li>
        <li>Videos: MP4 works on the most TVs. Keep them at the “Best size”, as very large videos can stutter.</li>
        <li>For a different size, choose how it fits in the screen’s settings.</li>
      </ul>
    </div>
  )
}

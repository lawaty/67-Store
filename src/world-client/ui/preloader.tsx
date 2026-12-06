import { brand } from "@/shared/brand"

/** Custom world boot screen: the 4FuN mark inside a rotating loader ring. */
export function WorldPreloader() {
  return (
    <div className="world-preloader" role="status" aria-live="polite" aria-label="Loading 4FuN world">
      <div className="world-preloader-mark">
        <span className="world-preloader-ring" aria-hidden="true" />
        <span className="world-preloader-ring world-preloader-ring--slow" aria-hidden="true" />
        <img src={brand.logo64} alt="" width={160} height={46} />
      </div>
      <p className="world-preloader-label">4FuN</p>
      <span className="world-preloader-sub">loading the city</span>
    </div>
  )
}

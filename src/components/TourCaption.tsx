import { useUiStore } from '../stores/uiStore';

/** Names what the tour is showing, with the way out. */
export function TourCaption() {
  const caption = useUiStore((s) => s.tour?.caption);
  const stopTour = useUiStore((s) => s.stopTour);
  return (
    <div className="tour">
      <p className="caption" role="status">{caption}</p>
      {caption && <button type="button" onClick={stopTour}>Stop the tour</button>}
    </div>
  );
}

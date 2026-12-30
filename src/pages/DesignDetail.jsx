import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Maximize2, X } from "lucide-react";
import DesignReviews from "../components/DesignReviews";
import usePortfolioData from "../data/usePortfolioData";

export default function DesignDetail() {
  const { designId } = useParams();
  return <DesignDetailContent key={designId} designId={designId} />;
}

function DesignDetailContent({ designId }) {
  const portfolioData = usePortfolioData();
  const portfolioItems = portfolioData.items;
  const portfolioRouteAliases = portfolioData.routeAliases;
  const navigate = useNavigate();
  const routeAlias = portfolioRouteAliases[designId];
  const resolvedDesignId = routeAlias?.targetId ?? designId;
  const sourceDesign = portfolioItems.find(item => item.id === resolvedDesignId);
  const design = sourceDesign && routeAlias ? { ...sourceDesign, ...routeAlias } : sourceDesign;
  const images = design?.galleryImages?.length
    ? design.galleryImages
    : design?.image ? [design.image] : [];
  const [selectedImage, setSelectedImage] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchStartX = useRef(null);

  useEffect(() => {
    if (!lightboxOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [lightboxOpen]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        if (lightboxOpen) setLightboxOpen(false);
        else navigate("/portfolio");
      }
      if (images.length > 1 && event.key === "ArrowRight") {
        setSelectedImage(current => (current + 1) % images.length);
      }
      if (images.length > 1 && event.key === "ArrowLeft") {
        setSelectedImage(current => (current - 1 + images.length) % images.length);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [designId, images.length, lightboxOpen, navigate]);

  if (!design) return <Navigate to="/portfolio" replace />;

  const showImage = offset => {
    setSelectedImage(current => (current + offset + images.length) % images.length);
  };

  const handleTouchStart = event => {
    touchStartX.current = event.changedTouches[0].clientX;
  };

  const handleTouchEnd = event => {
    if (touchStartX.current === null || images.length < 2) return;
    const distance = event.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(distance) > 45) showImage(distance < 0 ? 1 : -1);
    touchStartX.current = null;
  };

  const currentImage = images[selectedImage];

  return (
    <section className="inner-page design-detail-page">
      <Link to="/portfolio" className="detail-back-link">
        <ArrowLeft size={18} /> Back to henna gallery
      </Link>

      <div className="design-detail-heading">
        <span className="eyebrow">SRI'S MEHENDI ART</span>
        <h1>{design.title}</h1>
        <p className="page-intro">{design.caption}</p>
      </div>

      <div className="design-gallery">
        <div
          className="gallery-stage"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {images.length > 1 && (
            <button
              type="button"
              className="gallery-arrow gallery-arrow-left"
              onClick={() => showImage(-1)}
              aria-label="Previous gallery image"
            >
              <ArrowLeft size={22} />
            </button>
          )}
          <button
            type="button"
            className="gallery-zoom-button"
            onClick={() => setLightboxOpen(true)}
            aria-label="View image larger"
          >
            <img
              key={currentImage}
              src={currentImage}
              alt={`${design.title}, photo ${selectedImage + 1}`}
              className="gallery-main-image"
              fetchPriority="high"
            />
            <span className="gallery-zoom-hint"><Maximize2 size={17} /> Enlarge</span>
          </button>
          {images.length > 1 && (
            <button
              type="button"
              className="gallery-arrow gallery-arrow-right"
              onClick={() => showImage(1)}
              aria-label="Next gallery image"
            >
              <ArrowRight size={22} />
            </button>
          )}
        </div>

        <div className="gallery-controls">
          <span className="gallery-count">
            {String(selectedImage + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
          </span>
          {images.length > 1 && (
            <div className="gallery-thumbnails" aria-label="Choose a gallery image">
              {images.map((image, index) => (
                <button
                  type="button"
                  key={image}
                  className={index === selectedImage ? "gallery-thumbnail active" : "gallery-thumbnail"}
                  onClick={() => setSelectedImage(index)}
                  aria-label={`Show photo ${index + 1}`}
                  aria-pressed={index === selectedImage}
                >
                  <img src={image} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="design-detail-copy">
        <div>
          <span className={`work-type work-type-${design.workType}`}>
            {design.workType === "actual" ? "Sri's work" : "Inspiration / concept"}
          </span>
          <p className="design-detail-description">{design.description}</p>
          <p className="design-detail-caption">{design.caption}</p>
        </div>
        <dl className="design-detail-meta">
          <div><dt>Category</dt><dd>{design.category}</dd></div>
          <div><dt>Style</dt><dd>{design.style}</dd></div>
          <div><dt>Occasion</dt><dd>{design.occasion}</dd></div>
        </dl>
      </div>

      <DesignReviews designId={resolvedDesignId} designTitle={design.title} />

      {lightboxOpen && (
        <div
          className="gallery-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${design.title} enlarged gallery`}
          onClick={() => setLightboxOpen(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <button
            type="button"
            className="lightbox-close"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close enlarged image"
          >
            <X size={24} />
          </button>
          {images.length > 1 && (
            <button
              type="button"
              className="lightbox-arrow lightbox-arrow-left"
              onClick={event => { event.stopPropagation(); showImage(-1); }}
              aria-label="Previous gallery image"
            >
              <ArrowLeft size={24} />
            </button>
          )}
          <img
            className="gallery-lightbox-image"
            src={currentImage}
            alt={`${design.title}, photo ${selectedImage + 1}`}
            onClick={event => event.stopPropagation()}
          />
          {images.length > 1 && (
            <button
              type="button"
              className="lightbox-arrow lightbox-arrow-right"
              onClick={event => { event.stopPropagation(); showImage(1); }}
              aria-label="Next gallery image"
            >
              <ArrowRight size={24} />
            </button>
          )}
        </div>
      )}
    </section>
  );
}

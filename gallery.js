(function () {
  "use strict";

  /**
   * Responsive Justified Gallery
   * - Builds rows so that each row fills the container width
   * - Uses a target row height and adjusts per row based on image aspect ratios
   * - Reflows on resize using ResizeObserver (with window resize fallback)
   */

  var GALLERY_SELECTOR = "#gallery";
  var GAP_PX = 12; // Keep in sync with CSS --gap
  var TARGET_ROW_HEIGHT = 240;
  var MIN_ROW_HEIGHT = 160; // used for the last row fallback
  

  /**
   * Build a sample photo set using picsum.photos seeded images
   */
  function buildSamplePhotos() {
    var seeds = [
      "mountains",
      "city",
      "forest",
      "ocean",
      "desert",
      "bridge",
      "sunset",
      "waterfall",
      "road",
      "flower",
      "snow",
      "library",
      "cat",
      "dog",
      "bird",
      "coffee",
      "bicycle",
      "space",
      "beach",
      "night",
      "rain",
      "autumn",
      "spring",
      "summer",
      "winter"
    ];

    var photos = [];
    for (var i = 0; i < seeds.length; i++) {
      var seed = seeds[i];
      var w, h;
      // Rotate through a few aspect ratios
      switch (i % 5) {
        case 0:
          w = 1600;
          h = 1067; // ~3:2
          break;
        case 1:
          w = 900;
          h = 1200; // 3:4 (portrait)
          break;
        case 2:
          w = 1200;
          h = 800; // 3:2 (landscape)
          break;
        case 3:
          w = 1080;
          h = 1350; // 4:5 (portrait)
          break;
        default:
          w = 1400;
          h = 933; // ~3:2
          break;
      }
      photos.push({
        src: "https://picsum.photos/seed/" + encodeURIComponent(seed) + "/" + w + "/" + h,
        width: w,
        height: h,
        ratio: w / h,
        alt: seed.charAt(0).toUpperCase() + seed.slice(1)
      });
    }
    return photos;
  }

  /**
   * Create a DOM element helper
   */
  function el(tag, className) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }

  /**
   * Layout the gallery items into justified rows
   */
  function layoutGallery(container, items, options) {
    var gap = options.gap;
    var targetRowHeight = options.targetRowHeight;
    var minRowHeight = options.minRowHeight;

    var containerWidth = Math.floor(container.clientWidth);
    if (!containerWidth || containerWidth <= 0) return;

    // Clear contents before reflow
    container.textContent = "";
    container.style.setProperty("--gap", gap + "px");

    var currentRow = [];
    var aspectSum = 0;

    function commitRow(rowItems, justify, lastRow) {
      if (rowItems.length === 0) return;
      var row = el("div", "gallery-row");
      row.style.gap = gap + "px";

      var totalAspect = 0;
      for (var r = 0; r < rowItems.length; r++) totalAspect += rowItems[r].ratio;

      var rowHeight;
      if (justify && !lastRow) {
        // Exactly fill the container width (accounting for gaps)
        rowHeight = (containerWidth - gap * (rowItems.length - 1)) / totalAspect;
      } else {
        // Use target height, but don't let it explode
        var fitHeight = (containerWidth - gap * (rowItems.length - 1)) / totalAspect;
        rowHeight = Math.min(targetRowHeight, Math.max(minRowHeight, fitHeight));
      }

      rowHeight = Math.round(rowHeight);

      var usedWidth = 0;
      for (var i = 0; i < rowItems.length; i++) {
        var photo = rowItems[i];
        var isLastInRow = i === rowItems.length - 1;
        var widthPx;

        if (justify && !lastRow && !isLastInRow) {
          widthPx = Math.round(rowHeight * photo.ratio);
          usedWidth += widthPx;
        } else if (justify && !lastRow && isLastInRow) {
          // Make the last item take up the remaining space to compensate rounding
          var gapsTotal = gap * (rowItems.length - 1);
          widthPx = Math.max(1, containerWidth - gapsTotal - usedWidth);
        } else {
          widthPx = Math.round(rowHeight * photo.ratio);
        }

        var item = el("div", "gallery-item");
        item.style.width = widthPx + "px";
        item.style.height = rowHeight + "px";

        var img = document.createElement("img");
        img.src = photo.src;
        img.alt = photo.alt;
        img.loading = "lazy";
        img.decoding = "async";
        img.setAttribute("width", String(widthPx));
        img.setAttribute("height", String(rowHeight));

        item.appendChild(img);
        row.appendChild(item);
      }

      container.appendChild(row);
    }

    for (var idx = 0; idx < items.length; idx++) {
      var candidate = items[idx];
      currentRow.push(candidate);
      aspectSum += candidate.ratio;

      var rowWidthAtTarget = aspectSum * targetRowHeight + gap * (currentRow.length - 1);
      if (rowWidthAtTarget >= containerWidth) {
        commitRow(currentRow, true, false);
        currentRow = [];
        aspectSum = 0;
      }
    }

    // Last row (ragged, not fully justified)
    if (currentRow.length > 0) {
      commitRow(currentRow, false, true);
    }
  }

  /**
   * Debounce helper
   */
  function debounce(fn, delay) {
    var timerId;
    return function () {
      var ctx = this;
      var args = arguments;
      clearTimeout(timerId);
      timerId = setTimeout(function () {
        fn.apply(ctx, args);
      }, delay);
    };
  }

  function init() {
    var container = document.querySelector(GALLERY_SELECTOR);
    if (!container) return;

    var photos = buildSamplePhotos();
    var options = {
      gap: GAP_PX,
      targetRowHeight: TARGET_ROW_HEIGHT,
      minRowHeight: MIN_ROW_HEIGHT
    };

    var doLayout = function () {
      container.setAttribute("aria-busy", "true");
      layoutGallery(container, photos, options);
      container.setAttribute("aria-busy", "false");
    };

    var debouncedLayout = debounce(doLayout, 120);

    // Initial layout
    doLayout();

    // Re-layout on resize
    window.addEventListener("resize", debouncedLayout, { passive: true });

    // Re-layout when any image loads (capture to catch events from children)
    container.addEventListener("load", debouncedLayout, true);

    // Observe container size changes as well
    if (typeof ResizeObserver !== "undefined") {
      var lastWidth = Math.floor(container.clientWidth);
      var ro = new ResizeObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          var entry = entries[i];
          var width = Math.floor(entry.contentRect.width);
          if (width !== lastWidth) {
            lastWidth = width;
            debouncedLayout();
          }
        }
      });
      ro.observe(container);
    }
  }

  if (document.readyState === "complete" || document.readyState === "interactive") {
    init();
  } else {
    document.addEventListener("DOMContentLoaded", init);
  }
})();



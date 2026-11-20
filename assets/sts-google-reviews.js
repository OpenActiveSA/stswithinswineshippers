(function () {
  function stars(rating) {
    var n = Math.max(0, Math.min(5, Math.round(Number(rating) || 5)));
    return '★★★★★'.slice(0, n);
  }

  function cleanup(root) {
    if (typeof root._stsReviewsCleanup === 'function') {
      root._stsReviewsCleanup();
      root._stsReviewsCleanup = null;
    }
  }

  function initCarousel(root) {
    cleanup(root);

    var track = root.querySelector('[data-sts-review-track]');
    var items = Array.from(root.querySelectorAll('[data-sts-review]'));
    var dotsWrap = root.querySelector('[data-sts-review-dots]');
    if (!track || !dotsWrap || items.length === 0) return;

    var index = 0;
    var perView = 1;
    var pageCount = 1;
    var dots = [];

    function measure() {
      perView = window.matchMedia('(min-width: 750px)').matches ? 3 : 1;
      pageCount = Math.max(1, items.length - perView + 1);
      if (index > pageCount - 1) index = pageCount - 1;
      buildDots();
      goTo(index);
    }

    function buildDots() {
      dotsWrap.innerHTML = '';
      if (pageCount < 2) {
        dotsWrap.style.display = 'none';
        dots = [];
        return;
      }
      dotsWrap.style.display = '';
      for (var i = 0; i < pageCount; i++) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sts-testimonials__dot' + (i === index ? ' is-active' : '');
        btn.setAttribute('aria-label', 'Go to reviews ' + (i + 1));
        btn.addEventListener('click', onDotClick(i));
        dotsWrap.appendChild(btn);
      }
      dots = Array.from(dotsWrap.querySelectorAll('.sts-testimonials__dot'));
    }

    function onDotClick(i) {
      return function () {
        goTo(i);
      };
    }

    function goTo(next) {
      index = ((next % pageCount) + pageCount) % pageCount;
      var offset = (100 / perView) * index;
      track.style.transform = 'translateX(-' + offset + '%)';

      items.forEach(function (item, i) {
        item.classList.remove('is-center', 'is-side', 'is-hidden');
        if (i < index || i >= index + perView) {
          item.classList.add('is-hidden');
          return;
        }
        if (perView === 1) {
          item.classList.add('is-center');
          return;
        }
        if (i === index || i === index + perView - 1) {
          item.classList.add('is-side');
        } else {
          item.classList.add('is-center');
        }
      });

      dots.forEach(function (dot, i) {
        dot.classList.toggle('is-active', i === index);
      });
    }

    measure();
    window.addEventListener('resize', measure);
    root._stsReviewsCleanup = function () {
      window.removeEventListener('resize', measure);
    };
  }

  function renderReviews(root, reviews) {
    var track = root.querySelector('[data-sts-review-track]');
    if (!track || !reviews.length) return;

    track.innerHTML = reviews
      .map(function (review) {
        var quote = review.text || '';
        var author = review.author_name || 'Google reviewer';
        var rating = review.rating || 5;
        return (
          '<article class="sts-testimonial" data-sts-review>' +
          '<div class="sts-testimonial__stars" aria-hidden="true">' +
          stars(rating) +
          '</div>' +
          '<p class="sts-testimonial__quote"></p>' +
          '<p class="sts-testimonial__author"></p>' +
          '</article>'
        );
      })
      .join('');

    Array.from(track.querySelectorAll('[data-sts-review]')).forEach(function (card, i) {
      var quoteEl = card.querySelector('.sts-testimonial__quote');
      var authorEl = card.querySelector('.sts-testimonial__author');
      quoteEl.textContent = reviews[i].text || '';
      authorEl.textContent = reviews[i].author_name || 'Google reviewer';
    });

    initCarousel(root);
  }

  function usableReviews(reviews) {
    return (reviews || [])
      .filter(function (review) {
        return review && (review.rating || 0) >= 4 && (review.text || '').trim().length > 40;
      })
      .sort(function (a, b) {
        return (b.time || 0) - (a.time || 0);
      });
  }

  function fetchPlaceReviews(root, key) {
    var placeId = (root.getAttribute('data-google-place-id') || '').trim();
    var query = (root.getAttribute('data-google-query') || 'St Swithins Wine Shippers London').trim();
    var holder = document.createElement('div');
    holder.style.display = 'none';
    root.appendChild(holder);
    var service = new google.maps.places.PlacesService(holder);

    function onDetails(place, status) {
      if (status !== google.maps.places.PlacesServiceStatus.OK || !place) return;
      var reviews = usableReviews(place.reviews);
      if (reviews.length) renderReviews(root, reviews);
    }

    if (placeId) {
      service.getDetails(
        { placeId: placeId, fields: ['reviews', 'rating', 'user_ratings_total', 'url'], language: 'en' },
        onDetails
      );
      return;
    }

    service.findPlaceFromQuery({ query: query, fields: ['place_id', 'name'] }, function (results, status) {
      if (status !== google.maps.places.PlacesServiceStatus.OK || !results || !results[0]) return;
      service.getDetails(
        {
          placeId: results[0].place_id,
          fields: ['reviews', 'rating', 'user_ratings_total', 'url'],
          language: 'en'
        },
        onDetails
      );
    });
  }

  var pending = [];
  var mapsLoading = false;

  function loadMaps(key) {
    if (window.google && google.maps && google.maps.places) {
      pending.splice(0).forEach(function (root) {
        fetchPlaceReviews(root, key);
      });
      return;
    }
    if (mapsLoading) return;
    mapsLoading = true;
    window.stsOnGoogleMapsReady = function () {
      pending.splice(0).forEach(function (root) {
        fetchPlaceReviews(root, key);
      });
    };
    var script = document.createElement('script');
    script.src =
      'https://maps.googleapis.com/maps/api/js?key=' +
      encodeURIComponent(key) +
      '&libraries=places&callback=stsOnGoogleMapsReady';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }

  function enhance(root) {
    initCarousel(root);
    var key = (root.getAttribute('data-google-api-key') || '').trim();
    if (!key) return;
    pending.push(root);
    loadMaps(key);
  }

  function start() {
    document.querySelectorAll('[data-sts-testimonials]').forEach(enhance);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();

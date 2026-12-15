// 文章页图片懒加载 + 代码高亮
// 说明：图片的 sign 已由构建时的 rehype 插件写入 data-sign，不再需要运行时加载 md5.js
(function () {
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = src;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  function initLazyLoad() {
    loadScript("/static/js/animation.js")
      .then(function () {
        animationElementName = ".image-load";

        // Hook the loadImage function
        loadImage = function (index) {
          if (index >= imageElements.length) return;

          var image = imageElements[index];
          image.src = image.dataset.src;
          var img = new Image();
          img.src = image.src;

          // if the image is loaded or not loaded, load the next image
          img.onload = function () {
            loadImage(index + 1);
          };
          img.onerror = function () {
            loadImage(index + 1);
          };
        };

        // Hook the loadAnimation function
        loadAnimation = function (item) {
          if (item.classList.contains("image-loaded")) return;
          var grandSon = item.firstChild.firstChild;
          var sign = grandSon.dataset.sign;
          if (!sign) return;
          var img = new Image();
          img.src = grandSon.src;

          img.onload = function () {
            var percent = ((img.height / img.width) * 100).toFixed(5);
            var target = document.getElementById("lht" + sign);
            if (!target) return;
            var style = document.createElement("style");
            style.textContent = renderStyle(sign, percent);
            target.parentNode.insertBefore(style, target);
            item.classList.remove("image-load");
            item.classList.add("image-loaded");
          };
        };

        initImage();
      })
      .catch(function (err) {
        console.error("image lazy load failed", err);
      });
  }

  function renderStyle(sign, percent) {
    return (
      ".image-" + sign + " { width: 100%; padding-top: " + percent + "%; height: auto; }\n" +
      "@media only screen and (max-width: 1068px) { .image-" + sign + " { width: 100%; padding-top: " + percent + "%; height: auto; } }\n" +
      "@media only screen and (max-width: 734px) { .image-" + sign + " { width: 100%; padding-top: " + percent + "%; height: auto; } }"
    );
  }

  function syntaxHighlight() {
    // 没有代码块就不加载 highlight.js 及样式
    if (!document.querySelector("pre code")) return;

    var script = document.createElement("script");
    script.src = "https://cdn.staticfile.org/highlight.js/11.7.0/highlight.min.js";
    document.head.appendChild(script);

    var styleLight = document.createElement("link");
    styleLight.rel = "stylesheet";
    styleLight.href = "https://cdn.staticfile.org/highlight.js/11.7.0/styles/stackoverflow-light.min.css";

    var styleDark = document.createElement("link");
    styleDark.rel = "stylesheet";
    styleDark.href = "https://cdn.staticfile.org/highlight.js/11.7.0/styles/stackoverflow-dark.min.css";

    if (document.body.classList.contains("theme-dark")) {
      document.head.appendChild(styleDark);
    } else {
      document.head.appendChild(styleLight);
    }

    script.onload = function () {
      if (typeof hljs === "undefined") return;
      hljs.configure({ ignoreUnescapedHTML: true });
      document.querySelectorAll("pre code").forEach(function (el) {
        hljs.highlightElement(el);
      });
    };
  }

  syntaxHighlight();
  initLazyLoad();
})();

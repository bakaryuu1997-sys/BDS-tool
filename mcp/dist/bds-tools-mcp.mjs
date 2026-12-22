#!/usr/bin/env node
import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/uri-js/dist/es5/uri.all.js
var require_uri_all = __commonJS({
  "node_modules/uri-js/dist/es5/uri.all.js"(exports, module) {
    (function(global, factory) {
      typeof exports === "object" && typeof module !== "undefined" ? factory(exports) : typeof define === "function" && define.amd ? define(["exports"], factory) : factory(global.URI = global.URI || {});
    })(exports, function(exports2) {
      "use strict";
      function merge() {
        for (var _len = arguments.length, sets = Array(_len), _key = 0; _key < _len; _key++) {
          sets[_key] = arguments[_key];
        }
        if (sets.length > 1) {
          sets[0] = sets[0].slice(0, -1);
          var xl = sets.length - 1;
          for (var x = 1; x < xl; ++x) {
            sets[x] = sets[x].slice(1, -1);
          }
          sets[xl] = sets[xl].slice(1);
          return sets.join("");
        } else {
          return sets[0];
        }
      }
      function subexp(str) {
        return "(?:" + str + ")";
      }
      function typeOf(o) {
        return o === void 0 ? "undefined" : o === null ? "null" : Object.prototype.toString.call(o).split(" ").pop().split("]").shift().toLowerCase();
      }
      function toUpperCase(str) {
        return str.toUpperCase();
      }
      function toArray(obj) {
        return obj !== void 0 && obj !== null ? obj instanceof Array ? obj : typeof obj.length !== "number" || obj.split || obj.setInterval || obj.call ? [obj] : Array.prototype.slice.call(obj) : [];
      }
      function assign(target, source) {
        var obj = target;
        if (source) {
          for (var key in source) {
            obj[key] = source[key];
          }
        }
        return obj;
      }
      function buildExps(isIRI2) {
        var ALPHA$$ = "[A-Za-z]", CR$ = "[\\x0D]", DIGIT$$ = "[0-9]", DQUOTE$$ = "[\\x22]", HEXDIG$$2 = merge(DIGIT$$, "[A-Fa-f]"), LF$$ = "[\\x0A]", SP$$ = "[\\x20]", PCT_ENCODED$2 = subexp(subexp("%[EFef]" + HEXDIG$$2 + "%" + HEXDIG$$2 + HEXDIG$$2 + "%" + HEXDIG$$2 + HEXDIG$$2) + "|" + subexp("%[89A-Fa-f]" + HEXDIG$$2 + "%" + HEXDIG$$2 + HEXDIG$$2) + "|" + subexp("%" + HEXDIG$$2 + HEXDIG$$2)), GEN_DELIMS$$ = "[\\:\\/\\?\\#\\[\\]\\@]", SUB_DELIMS$$ = "[\\!\\$\\&\\'\\(\\)\\*\\+\\,\\;\\=]", RESERVED$$ = merge(GEN_DELIMS$$, SUB_DELIMS$$), UCSCHAR$$ = isIRI2 ? "[\\xA0-\\u200D\\u2010-\\u2029\\u202F-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFEF]" : "[]", IPRIVATE$$ = isIRI2 ? "[\\uE000-\\uF8FF]" : "[]", UNRESERVED$$2 = merge(ALPHA$$, DIGIT$$, "[\\-\\.\\_\\~]", UCSCHAR$$), SCHEME$ = subexp(ALPHA$$ + merge(ALPHA$$, DIGIT$$, "[\\+\\-\\.]") + "*"), USERINFO$ = subexp(subexp(PCT_ENCODED$2 + "|" + merge(UNRESERVED$$2, SUB_DELIMS$$, "[\\:]")) + "*"), DEC_OCTET$ = subexp(subexp("25[0-5]") + "|" + subexp("2[0-4]" + DIGIT$$) + "|" + subexp("1" + DIGIT$$ + DIGIT$$) + "|" + subexp("[1-9]" + DIGIT$$) + "|" + DIGIT$$), DEC_OCTET_RELAXED$ = subexp(subexp("25[0-5]") + "|" + subexp("2[0-4]" + DIGIT$$) + "|" + subexp("1" + DIGIT$$ + DIGIT$$) + "|" + subexp("0?[1-9]" + DIGIT$$) + "|0?0?" + DIGIT$$), IPV4ADDRESS$ = subexp(DEC_OCTET_RELAXED$ + "\\." + DEC_OCTET_RELAXED$ + "\\." + DEC_OCTET_RELAXED$ + "\\." + DEC_OCTET_RELAXED$), H16$ = subexp(HEXDIG$$2 + "{1,4}"), LS32$ = subexp(subexp(H16$ + "\\:" + H16$) + "|" + IPV4ADDRESS$), IPV6ADDRESS1$ = subexp(subexp(H16$ + "\\:") + "{6}" + LS32$), IPV6ADDRESS2$ = subexp("\\:\\:" + subexp(H16$ + "\\:") + "{5}" + LS32$), IPV6ADDRESS3$ = subexp(subexp(H16$) + "?\\:\\:" + subexp(H16$ + "\\:") + "{4}" + LS32$), IPV6ADDRESS4$ = subexp(subexp(subexp(H16$ + "\\:") + "{0,1}" + H16$) + "?\\:\\:" + subexp(H16$ + "\\:") + "{3}" + LS32$), IPV6ADDRESS5$ = subexp(subexp(subexp(H16$ + "\\:") + "{0,2}" + H16$) + "?\\:\\:" + subexp(H16$ + "\\:") + "{2}" + LS32$), IPV6ADDRESS6$ = subexp(subexp(subexp(H16$ + "\\:") + "{0,3}" + H16$) + "?\\:\\:" + H16$ + "\\:" + LS32$), IPV6ADDRESS7$ = subexp(subexp(subexp(H16$ + "\\:") + "{0,4}" + H16$) + "?\\:\\:" + LS32$), IPV6ADDRESS8$ = subexp(subexp(subexp(H16$ + "\\:") + "{0,5}" + H16$) + "?\\:\\:" + H16$), IPV6ADDRESS9$ = subexp(subexp(subexp(H16$ + "\\:") + "{0,6}" + H16$) + "?\\:\\:"), IPV6ADDRESS$ = subexp([IPV6ADDRESS1$, IPV6ADDRESS2$, IPV6ADDRESS3$, IPV6ADDRESS4$, IPV6ADDRESS5$, IPV6ADDRESS6$, IPV6ADDRESS7$, IPV6ADDRESS8$, IPV6ADDRESS9$].join("|")), ZONEID$ = subexp(subexp(UNRESERVED$$2 + "|" + PCT_ENCODED$2) + "+"), IPV6ADDRZ$ = subexp(IPV6ADDRESS$ + "\\%25" + ZONEID$), IPV6ADDRZ_RELAXED$ = subexp(IPV6ADDRESS$ + subexp("\\%25|\\%(?!" + HEXDIG$$2 + "{2})") + ZONEID$), IPVFUTURE$ = subexp("[vV]" + HEXDIG$$2 + "+\\." + merge(UNRESERVED$$2, SUB_DELIMS$$, "[\\:]") + "+"), IP_LITERAL$ = subexp("\\[" + subexp(IPV6ADDRZ_RELAXED$ + "|" + IPV6ADDRESS$ + "|" + IPVFUTURE$) + "\\]"), REG_NAME$ = subexp(subexp(PCT_ENCODED$2 + "|" + merge(UNRESERVED$$2, SUB_DELIMS$$)) + "*"), HOST$ = subexp(IP_LITERAL$ + "|" + IPV4ADDRESS$ + "(?!" + REG_NAME$ + ")|" + REG_NAME$), PORT$ = subexp(DIGIT$$ + "*"), AUTHORITY$ = subexp(subexp(USERINFO$ + "@") + "?" + HOST$ + subexp("\\:" + PORT$) + "?"), PCHAR$ = subexp(PCT_ENCODED$2 + "|" + merge(UNRESERVED$$2, SUB_DELIMS$$, "[\\:\\@]")), SEGMENT$ = subexp(PCHAR$ + "*"), SEGMENT_NZ$ = subexp(PCHAR$ + "+"), SEGMENT_NZ_NC$ = subexp(subexp(PCT_ENCODED$2 + "|" + merge(UNRESERVED$$2, SUB_DELIMS$$, "[\\@]")) + "+"), PATH_ABEMPTY$ = subexp(subexp("\\/" + SEGMENT$) + "*"), PATH_ABSOLUTE$ = subexp("\\/" + subexp(SEGMENT_NZ$ + PATH_ABEMPTY$) + "?"), PATH_NOSCHEME$ = subexp(SEGMENT_NZ_NC$ + PATH_ABEMPTY$), PATH_ROOTLESS$ = subexp(SEGMENT_NZ$ + PATH_ABEMPTY$), PATH_EMPTY$ = "(?!" + PCHAR$ + ")", PATH$ = subexp(PATH_ABEMPTY$ + "|" + PATH_ABSOLUTE$ + "|" + PATH_NOSCHEME$ + "|" + PATH_ROOTLESS$ + "|" + PATH_EMPTY$), QUERY$ = subexp(subexp(PCHAR$ + "|" + merge("[\\/\\?]", IPRIVATE$$)) + "*"), FRAGMENT$ = subexp(subexp(PCHAR$ + "|[\\/\\?]") + "*"), HIER_PART$ = subexp(subexp("\\/\\/" + AUTHORITY$ + PATH_ABEMPTY$) + "|" + PATH_ABSOLUTE$ + "|" + PATH_ROOTLESS$ + "|" + PATH_EMPTY$), URI$ = subexp(SCHEME$ + "\\:" + HIER_PART$ + subexp("\\?" + QUERY$) + "?" + subexp("\\#" + FRAGMENT$) + "?"), RELATIVE_PART$ = subexp(subexp("\\/\\/" + AUTHORITY$ + PATH_ABEMPTY$) + "|" + PATH_ABSOLUTE$ + "|" + PATH_NOSCHEME$ + "|" + PATH_EMPTY$), RELATIVE$ = subexp(RELATIVE_PART$ + subexp("\\?" + QUERY$) + "?" + subexp("\\#" + FRAGMENT$) + "?"), URI_REFERENCE$ = subexp(URI$ + "|" + RELATIVE$), ABSOLUTE_URI$ = subexp(SCHEME$ + "\\:" + HIER_PART$ + subexp("\\?" + QUERY$) + "?"), GENERIC_REF$ = "^(" + SCHEME$ + ")\\:" + subexp(subexp("\\/\\/(" + subexp("(" + USERINFO$ + ")@") + "?(" + HOST$ + ")" + subexp("\\:(" + PORT$ + ")") + "?)") + "?(" + PATH_ABEMPTY$ + "|" + PATH_ABSOLUTE$ + "|" + PATH_ROOTLESS$ + "|" + PATH_EMPTY$ + ")") + subexp("\\?(" + QUERY$ + ")") + "?" + subexp("\\#(" + FRAGMENT$ + ")") + "?$", RELATIVE_REF$ = "^(){0}" + subexp(subexp("\\/\\/(" + subexp("(" + USERINFO$ + ")@") + "?(" + HOST$ + ")" + subexp("\\:(" + PORT$ + ")") + "?)") + "?(" + PATH_ABEMPTY$ + "|" + PATH_ABSOLUTE$ + "|" + PATH_NOSCHEME$ + "|" + PATH_EMPTY$ + ")") + subexp("\\?(" + QUERY$ + ")") + "?" + subexp("\\#(" + FRAGMENT$ + ")") + "?$", ABSOLUTE_REF$ = "^(" + SCHEME$ + ")\\:" + subexp(subexp("\\/\\/(" + subexp("(" + USERINFO$ + ")@") + "?(" + HOST$ + ")" + subexp("\\:(" + PORT$ + ")") + "?)") + "?(" + PATH_ABEMPTY$ + "|" + PATH_ABSOLUTE$ + "|" + PATH_ROOTLESS$ + "|" + PATH_EMPTY$ + ")") + subexp("\\?(" + QUERY$ + ")") + "?$", SAMEDOC_REF$ = "^" + subexp("\\#(" + FRAGMENT$ + ")") + "?$", AUTHORITY_REF$ = "^" + subexp("(" + USERINFO$ + ")@") + "?(" + HOST$ + ")" + subexp("\\:(" + PORT$ + ")") + "?$";
        return {
          NOT_SCHEME: new RegExp(merge("[^]", ALPHA$$, DIGIT$$, "[\\+\\-\\.]"), "g"),
          NOT_USERINFO: new RegExp(merge("[^\\%\\:]", UNRESERVED$$2, SUB_DELIMS$$), "g"),
          NOT_HOST: new RegExp(merge("[^\\%\\[\\]\\:]", UNRESERVED$$2, SUB_DELIMS$$), "g"),
          NOT_PATH: new RegExp(merge("[^\\%\\/\\:\\@]", UNRESERVED$$2, SUB_DELIMS$$), "g"),
          NOT_PATH_NOSCHEME: new RegExp(merge("[^\\%\\/\\@]", UNRESERVED$$2, SUB_DELIMS$$), "g"),
          NOT_QUERY: new RegExp(merge("[^\\%]", UNRESERVED$$2, SUB_DELIMS$$, "[\\:\\@\\/\\?]", IPRIVATE$$), "g"),
          NOT_FRAGMENT: new RegExp(merge("[^\\%]", UNRESERVED$$2, SUB_DELIMS$$, "[\\:\\@\\/\\?]"), "g"),
          ESCAPE: new RegExp(merge("[^]", UNRESERVED$$2, SUB_DELIMS$$), "g"),
          UNRESERVED: new RegExp(UNRESERVED$$2, "g"),
          OTHER_CHARS: new RegExp(merge("[^\\%]", UNRESERVED$$2, RESERVED$$), "g"),
          PCT_ENCODED: new RegExp(PCT_ENCODED$2, "g"),
          IPV4ADDRESS: new RegExp("^(" + IPV4ADDRESS$ + ")$"),
          IPV6ADDRESS: new RegExp("^\\[?(" + IPV6ADDRESS$ + ")" + subexp(subexp("\\%25|\\%(?!" + HEXDIG$$2 + "{2})") + "(" + ZONEID$ + ")") + "?\\]?$")
          //RFC 6874, with relaxed parsing rules
        };
      }
      var URI_PROTOCOL = buildExps(false);
      var IRI_PROTOCOL = buildExps(true);
      var slicedToArray = /* @__PURE__ */ function() {
        function sliceIterator(arr, i) {
          var _arr = [];
          var _n = true;
          var _d = false;
          var _e = void 0;
          try {
            for (var _i = arr[Symbol.iterator](), _s; !(_n = (_s = _i.next()).done); _n = true) {
              _arr.push(_s.value);
              if (i && _arr.length === i) break;
            }
          } catch (err) {
            _d = true;
            _e = err;
          } finally {
            try {
              if (!_n && _i["return"]) _i["return"]();
            } finally {
              if (_d) throw _e;
            }
          }
          return _arr;
        }
        return function(arr, i) {
          if (Array.isArray(arr)) {
            return arr;
          } else if (Symbol.iterator in Object(arr)) {
            return sliceIterator(arr, i);
          } else {
            throw new TypeError("Invalid attempt to destructure non-iterable instance");
          }
        };
      }();
      var toConsumableArray = function(arr) {
        if (Array.isArray(arr)) {
          for (var i = 0, arr2 = Array(arr.length); i < arr.length; i++) arr2[i] = arr[i];
          return arr2;
        } else {
          return Array.from(arr);
        }
      };
      var maxInt = 2147483647;
      var base = 36;
      var tMin = 1;
      var tMax = 26;
      var skew = 38;
      var damp = 700;
      var initialBias = 72;
      var initialN = 128;
      var delimiter = "-";
      var regexPunycode = /^xn--/;
      var regexNonASCII = /[^\0-\x7E]/;
      var regexSeparators = /[\x2E\u3002\uFF0E\uFF61]/g;
      var errors = {
        "overflow": "Overflow: input needs wider integers to process",
        "not-basic": "Illegal input >= 0x80 (not a basic code point)",
        "invalid-input": "Invalid input"
      };
      var baseMinusTMin = base - tMin;
      var floor = Math.floor;
      var stringFromCharCode = String.fromCharCode;
      function error$1(type) {
        throw new RangeError(errors[type]);
      }
      function map(array, fn) {
        var result = [];
        var length = array.length;
        while (length--) {
          result[length] = fn(array[length]);
        }
        return result;
      }
      function mapDomain(string, fn) {
        var parts = string.split("@");
        var result = "";
        if (parts.length > 1) {
          result = parts[0] + "@";
          string = parts[1];
        }
        string = string.replace(regexSeparators, ".");
        var labels = string.split(".");
        var encoded = map(labels, fn).join(".");
        return result + encoded;
      }
      function ucs2decode(string) {
        var output = [];
        var counter = 0;
        var length = string.length;
        while (counter < length) {
          var value = string.charCodeAt(counter++);
          if (value >= 55296 && value <= 56319 && counter < length) {
            var extra = string.charCodeAt(counter++);
            if ((extra & 64512) == 56320) {
              output.push(((value & 1023) << 10) + (extra & 1023) + 65536);
            } else {
              output.push(value);
              counter--;
            }
          } else {
            output.push(value);
          }
        }
        return output;
      }
      var ucs2encode = function ucs2encode2(array) {
        return String.fromCodePoint.apply(String, toConsumableArray(array));
      };
      var basicToDigit = function basicToDigit2(codePoint) {
        if (codePoint - 48 < 10) {
          return codePoint - 22;
        }
        if (codePoint - 65 < 26) {
          return codePoint - 65;
        }
        if (codePoint - 97 < 26) {
          return codePoint - 97;
        }
        return base;
      };
      var digitToBasic = function digitToBasic2(digit, flag) {
        return digit + 22 + 75 * (digit < 26) - ((flag != 0) << 5);
      };
      var adapt = function adapt2(delta, numPoints, firstTime) {
        var k = 0;
        delta = firstTime ? floor(delta / damp) : delta >> 1;
        delta += floor(delta / numPoints);
        for (
          ;
          /* no initialization */
          delta > baseMinusTMin * tMax >> 1;
          k += base
        ) {
          delta = floor(delta / baseMinusTMin);
        }
        return floor(k + (baseMinusTMin + 1) * delta / (delta + skew));
      };
      var decode = function decode2(input) {
        var output = [];
        var inputLength = input.length;
        var i = 0;
        var n = initialN;
        var bias = initialBias;
        var basic = input.lastIndexOf(delimiter);
        if (basic < 0) {
          basic = 0;
        }
        for (var j = 0; j < basic; ++j) {
          if (input.charCodeAt(j) >= 128) {
            error$1("not-basic");
          }
          output.push(input.charCodeAt(j));
        }
        for (var index = basic > 0 ? basic + 1 : 0; index < inputLength; ) {
          var oldi = i;
          for (
            var w = 1, k = base;
            ;
            /* no condition */
            k += base
          ) {
            if (index >= inputLength) {
              error$1("invalid-input");
            }
            var digit = basicToDigit(input.charCodeAt(index++));
            if (digit >= base || digit > floor((maxInt - i) / w)) {
              error$1("overflow");
            }
            i += digit * w;
            var t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias;
            if (digit < t) {
              break;
            }
            var baseMinusT = base - t;
            if (w > floor(maxInt / baseMinusT)) {
              error$1("overflow");
            }
            w *= baseMinusT;
          }
          var out = output.length + 1;
          bias = adapt(i - oldi, out, oldi == 0);
          if (floor(i / out) > maxInt - n) {
            error$1("overflow");
          }
          n += floor(i / out);
          i %= out;
          output.splice(i++, 0, n);
        }
        return String.fromCodePoint.apply(String, output);
      };
      var encode = function encode2(input) {
        var output = [];
        input = ucs2decode(input);
        var inputLength = input.length;
        var n = initialN;
        var delta = 0;
        var bias = initialBias;
        var _iteratorNormalCompletion = true;
        var _didIteratorError = false;
        var _iteratorError = void 0;
        try {
          for (var _iterator = input[Symbol.iterator](), _step; !(_iteratorNormalCompletion = (_step = _iterator.next()).done); _iteratorNormalCompletion = true) {
            var _currentValue2 = _step.value;
            if (_currentValue2 < 128) {
              output.push(stringFromCharCode(_currentValue2));
            }
          }
        } catch (err) {
          _didIteratorError = true;
          _iteratorError = err;
        } finally {
          try {
            if (!_iteratorNormalCompletion && _iterator.return) {
              _iterator.return();
            }
          } finally {
            if (_didIteratorError) {
              throw _iteratorError;
            }
          }
        }
        var basicLength = output.length;
        var handledCPCount = basicLength;
        if (basicLength) {
          output.push(delimiter);
        }
        while (handledCPCount < inputLength) {
          var m = maxInt;
          var _iteratorNormalCompletion2 = true;
          var _didIteratorError2 = false;
          var _iteratorError2 = void 0;
          try {
            for (var _iterator2 = input[Symbol.iterator](), _step2; !(_iteratorNormalCompletion2 = (_step2 = _iterator2.next()).done); _iteratorNormalCompletion2 = true) {
              var currentValue = _step2.value;
              if (currentValue >= n && currentValue < m) {
                m = currentValue;
              }
            }
          } catch (err) {
            _didIteratorError2 = true;
            _iteratorError2 = err;
          } finally {
            try {
              if (!_iteratorNormalCompletion2 && _iterator2.return) {
                _iterator2.return();
              }
            } finally {
              if (_didIteratorError2) {
                throw _iteratorError2;
              }
            }
          }
          var handledCPCountPlusOne = handledCPCount + 1;
          if (m - n > floor((maxInt - delta) / handledCPCountPlusOne)) {
            error$1("overflow");
          }
          delta += (m - n) * handledCPCountPlusOne;
          n = m;
          var _iteratorNormalCompletion3 = true;
          var _didIteratorError3 = false;
          var _iteratorError3 = void 0;
          try {
            for (var _iterator3 = input[Symbol.iterator](), _step3; !(_iteratorNormalCompletion3 = (_step3 = _iterator3.next()).done); _iteratorNormalCompletion3 = true) {
              var _currentValue = _step3.value;
              if (_currentValue < n && ++delta > maxInt) {
                error$1("overflow");
              }
              if (_currentValue == n) {
                var q = delta;
                for (
                  var k = base;
                  ;
                  /* no condition */
                  k += base
                ) {
                  var t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias;
                  if (q < t) {
                    break;
                  }
                  var qMinusT = q - t;
                  var baseMinusT = base - t;
                  output.push(stringFromCharCode(digitToBasic(t + qMinusT % baseMinusT, 0)));
                  q = floor(qMinusT / baseMinusT);
                }
                output.push(stringFromCharCode(digitToBasic(q, 0)));
                bias = adapt(delta, handledCPCountPlusOne, handledCPCount == basicLength);
                delta = 0;
                ++handledCPCount;
              }
            }
          } catch (err) {
            _didIteratorError3 = true;
            _iteratorError3 = err;
          } finally {
            try {
              if (!_iteratorNormalCompletion3 && _iterator3.return) {
                _iterator3.return();
              }
            } finally {
              if (_didIteratorError3) {
                throw _iteratorError3;
              }
            }
          }
          ++delta;
          ++n;
        }
        return output.join("");
      };
      var toUnicode = function toUnicode2(input) {
        return mapDomain(input, function(string) {
          return regexPunycode.test(string) ? decode(string.slice(4).toLowerCase()) : string;
        });
      };
      var toASCII = function toASCII2(input) {
        return mapDomain(input, function(string) {
          return regexNonASCII.test(string) ? "xn--" + encode(string) : string;
        });
      };
      var punycode = {
        /**
         * A string representing the current Punycode.js version number.
         * @memberOf punycode
         * @type String
         */
        "version": "2.1.0",
        /**
         * An object of methods to convert from JavaScript's internal character
         * representation (UCS-2) to Unicode code points, and back.
         * @see <https://mathiasbynens.be/notes/javascript-encoding>
         * @memberOf punycode
         * @type Object
         */
        "ucs2": {
          "decode": ucs2decode,
          "encode": ucs2encode
        },
        "decode": decode,
        "encode": encode,
        "toASCII": toASCII,
        "toUnicode": toUnicode
      };
      var SCHEMES = {};
      function pctEncChar(chr) {
        var c = chr.charCodeAt(0);
        var e2 = void 0;
        if (c < 16) e2 = "%0" + c.toString(16).toUpperCase();
        else if (c < 128) e2 = "%" + c.toString(16).toUpperCase();
        else if (c < 2048) e2 = "%" + (c >> 6 | 192).toString(16).toUpperCase() + "%" + (c & 63 | 128).toString(16).toUpperCase();
        else e2 = "%" + (c >> 12 | 224).toString(16).toUpperCase() + "%" + (c >> 6 & 63 | 128).toString(16).toUpperCase() + "%" + (c & 63 | 128).toString(16).toUpperCase();
        return e2;
      }
      function pctDecChars(str) {
        var newStr = "";
        var i = 0;
        var il = str.length;
        while (i < il) {
          var c = parseInt(str.substr(i + 1, 2), 16);
          if (c < 128) {
            newStr += String.fromCharCode(c);
            i += 3;
          } else if (c >= 194 && c < 224) {
            if (il - i >= 6) {
              var c2 = parseInt(str.substr(i + 4, 2), 16);
              newStr += String.fromCharCode((c & 31) << 6 | c2 & 63);
            } else {
              newStr += str.substr(i, 6);
            }
            i += 6;
          } else if (c >= 224) {
            if (il - i >= 9) {
              var _c = parseInt(str.substr(i + 4, 2), 16);
              var c3 = parseInt(str.substr(i + 7, 2), 16);
              newStr += String.fromCharCode((c & 15) << 12 | (_c & 63) << 6 | c3 & 63);
            } else {
              newStr += str.substr(i, 9);
            }
            i += 9;
          } else {
            newStr += str.substr(i, 3);
            i += 3;
          }
        }
        return newStr;
      }
      function _normalizeComponentEncoding(components, protocol) {
        function decodeUnreserved2(str) {
          var decStr = pctDecChars(str);
          return !decStr.match(protocol.UNRESERVED) ? str : decStr;
        }
        if (components.scheme) components.scheme = String(components.scheme).replace(protocol.PCT_ENCODED, decodeUnreserved2).toLowerCase().replace(protocol.NOT_SCHEME, "");
        if (components.userinfo !== void 0) components.userinfo = String(components.userinfo).replace(protocol.PCT_ENCODED, decodeUnreserved2).replace(protocol.NOT_USERINFO, pctEncChar).replace(protocol.PCT_ENCODED, toUpperCase);
        if (components.host !== void 0) components.host = String(components.host).replace(protocol.PCT_ENCODED, decodeUnreserved2).toLowerCase().replace(protocol.NOT_HOST, pctEncChar).replace(protocol.PCT_ENCODED, toUpperCase);
        if (components.path !== void 0) components.path = String(components.path).replace(protocol.PCT_ENCODED, decodeUnreserved2).replace(components.scheme ? protocol.NOT_PATH : protocol.NOT_PATH_NOSCHEME, pctEncChar).replace(protocol.PCT_ENCODED, toUpperCase);
        if (components.query !== void 0) components.query = String(components.query).replace(protocol.PCT_ENCODED, decodeUnreserved2).replace(protocol.NOT_QUERY, pctEncChar).replace(protocol.PCT_ENCODED, toUpperCase);
        if (components.fragment !== void 0) components.fragment = String(components.fragment).replace(protocol.PCT_ENCODED, decodeUnreserved2).replace(protocol.NOT_FRAGMENT, pctEncChar).replace(protocol.PCT_ENCODED, toUpperCase);
        return components;
      }
      function _stripLeadingZeros(str) {
        return str.replace(/^0*(.*)/, "$1") || "0";
      }
      function _normalizeIPv4(host, protocol) {
        var matches = host.match(protocol.IPV4ADDRESS) || [];
        var _matches = slicedToArray(matches, 2), address = _matches[1];
        if (address) {
          return address.split(".").map(_stripLeadingZeros).join(".");
        } else {
          return host;
        }
      }
      function _normalizeIPv6(host, protocol) {
        var matches = host.match(protocol.IPV6ADDRESS) || [];
        var _matches2 = slicedToArray(matches, 3), address = _matches2[1], zone = _matches2[2];
        if (address) {
          var _address$toLowerCase$ = address.toLowerCase().split("::").reverse(), _address$toLowerCase$2 = slicedToArray(_address$toLowerCase$, 2), last = _address$toLowerCase$2[0], first = _address$toLowerCase$2[1];
          var firstFields = first ? first.split(":").map(_stripLeadingZeros) : [];
          var lastFields = last.split(":").map(_stripLeadingZeros);
          var isLastFieldIPv4Address = protocol.IPV4ADDRESS.test(lastFields[lastFields.length - 1]);
          var fieldCount = isLastFieldIPv4Address ? 7 : 8;
          var lastFieldsStart = lastFields.length - fieldCount;
          var fields = Array(fieldCount);
          for (var x = 0; x < fieldCount; ++x) {
            fields[x] = firstFields[x] || lastFields[lastFieldsStart + x] || "";
          }
          if (isLastFieldIPv4Address) {
            fields[fieldCount - 1] = _normalizeIPv4(fields[fieldCount - 1], protocol);
          }
          var allZeroFields = fields.reduce(function(acc, field, index) {
            if (!field || field === "0") {
              var lastLongest = acc[acc.length - 1];
              if (lastLongest && lastLongest.index + lastLongest.length === index) {
                lastLongest.length++;
              } else {
                acc.push({ index, length: 1 });
              }
            }
            return acc;
          }, []);
          var longestZeroFields = allZeroFields.sort(function(a, b) {
            return b.length - a.length;
          })[0];
          var newHost = void 0;
          if (longestZeroFields && longestZeroFields.length > 1) {
            var newFirst = fields.slice(0, longestZeroFields.index);
            var newLast = fields.slice(longestZeroFields.index + longestZeroFields.length);
            newHost = newFirst.join(":") + "::" + newLast.join(":");
          } else {
            newHost = fields.join(":");
          }
          if (zone) {
            newHost += "%" + zone;
          }
          return newHost;
        } else {
          return host;
        }
      }
      var URI_PARSE = /^(?:([^:\/?#]+):)?(?:\/\/((?:([^\/?#@]*)@)?(\[[^\/?#\]]+\]|[^\/?#:]*)(?:\:(\d*))?))?([^?#]*)(?:\?([^#]*))?(?:#((?:.|\n|\r)*))?/i;
      var NO_MATCH_IS_UNDEFINED = "".match(/(){0}/)[1] === void 0;
      function parse(uriString) {
        var options = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
        var components = {};
        var protocol = options.iri !== false ? IRI_PROTOCOL : URI_PROTOCOL;
        if (options.reference === "suffix") uriString = (options.scheme ? options.scheme + ":" : "") + "//" + uriString;
        var matches = uriString.match(URI_PARSE);
        if (matches) {
          if (NO_MATCH_IS_UNDEFINED) {
            components.scheme = matches[1];
            components.userinfo = matches[3];
            components.host = matches[4];
            components.port = parseInt(matches[5], 10);
            components.path = matches[6] || "";
            components.query = matches[7];
            components.fragment = matches[8];
            if (isNaN(components.port)) {
              components.port = matches[5];
            }
          } else {
            components.scheme = matches[1] || void 0;
            components.userinfo = uriString.indexOf("@") !== -1 ? matches[3] : void 0;
            components.host = uriString.indexOf("//") !== -1 ? matches[4] : void 0;
            components.port = parseInt(matches[5], 10);
            components.path = matches[6] || "";
            components.query = uriString.indexOf("?") !== -1 ? matches[7] : void 0;
            components.fragment = uriString.indexOf("#") !== -1 ? matches[8] : void 0;
            if (isNaN(components.port)) {
              components.port = uriString.match(/\/\/(?:.|\n)*\:(?:\/|\?|\#|$)/) ? matches[4] : void 0;
            }
          }
          if (components.host) {
            components.host = _normalizeIPv6(_normalizeIPv4(components.host, protocol), protocol);
          }
          if (components.scheme === void 0 && components.userinfo === void 0 && components.host === void 0 && components.port === void 0 && !components.path && components.query === void 0) {
            components.reference = "same-document";
          } else if (components.scheme === void 0) {
            components.reference = "relative";
          } else if (components.fragment === void 0) {
            components.reference = "absolute";
          } else {
            components.reference = "uri";
          }
          if (options.reference && options.reference !== "suffix" && options.reference !== components.reference) {
            components.error = components.error || "URI is not a " + options.reference + " reference.";
          }
          var schemeHandler = SCHEMES[(options.scheme || components.scheme || "").toLowerCase()];
          if (!options.unicodeSupport && (!schemeHandler || !schemeHandler.unicodeSupport)) {
            if (components.host && (options.domainHost || schemeHandler && schemeHandler.domainHost)) {
              try {
                components.host = punycode.toASCII(components.host.replace(protocol.PCT_ENCODED, pctDecChars).toLowerCase());
              } catch (e2) {
                components.error = components.error || "Host's domain name can not be converted to ASCII via punycode: " + e2;
              }
            }
            _normalizeComponentEncoding(components, URI_PROTOCOL);
          } else {
            _normalizeComponentEncoding(components, protocol);
          }
          if (schemeHandler && schemeHandler.parse) {
            schemeHandler.parse(components, options);
          }
        } else {
          components.error = components.error || "URI can not be parsed.";
        }
        return components;
      }
      function _recomposeAuthority(components, options) {
        var protocol = options.iri !== false ? IRI_PROTOCOL : URI_PROTOCOL;
        var uriTokens = [];
        if (components.userinfo !== void 0) {
          uriTokens.push(components.userinfo);
          uriTokens.push("@");
        }
        if (components.host !== void 0) {
          uriTokens.push(_normalizeIPv6(_normalizeIPv4(String(components.host), protocol), protocol).replace(protocol.IPV6ADDRESS, function(_, $1, $2) {
            return "[" + $1 + ($2 ? "%25" + $2 : "") + "]";
          }));
        }
        if (typeof components.port === "number" || typeof components.port === "string") {
          uriTokens.push(":");
          uriTokens.push(String(components.port));
        }
        return uriTokens.length ? uriTokens.join("") : void 0;
      }
      var RDS1 = /^\.\.?\//;
      var RDS2 = /^\/\.(\/|$)/;
      var RDS3 = /^\/\.\.(\/|$)/;
      var RDS5 = /^\/?(?:.|\n)*?(?=\/|$)/;
      function removeDotSegments(input) {
        var output = [];
        while (input.length) {
          if (input.match(RDS1)) {
            input = input.replace(RDS1, "");
          } else if (input.match(RDS2)) {
            input = input.replace(RDS2, "/");
          } else if (input.match(RDS3)) {
            input = input.replace(RDS3, "/");
            output.pop();
          } else if (input === "." || input === "..") {
            input = "";
          } else {
            var im = input.match(RDS5);
            if (im) {
              var s = im[0];
              input = input.slice(s.length);
              output.push(s);
            } else {
              throw new Error("Unexpected dot segment condition");
            }
          }
        }
        return output.join("");
      }
      function serialize(components) {
        var options = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
        var protocol = options.iri ? IRI_PROTOCOL : URI_PROTOCOL;
        var uriTokens = [];
        var schemeHandler = SCHEMES[(options.scheme || components.scheme || "").toLowerCase()];
        if (schemeHandler && schemeHandler.serialize) schemeHandler.serialize(components, options);
        if (components.host) {
          if (protocol.IPV6ADDRESS.test(components.host)) {
          } else if (options.domainHost || schemeHandler && schemeHandler.domainHost) {
            try {
              components.host = !options.iri ? punycode.toASCII(components.host.replace(protocol.PCT_ENCODED, pctDecChars).toLowerCase()) : punycode.toUnicode(components.host);
            } catch (e2) {
              components.error = components.error || "Host's domain name can not be converted to " + (!options.iri ? "ASCII" : "Unicode") + " via punycode: " + e2;
            }
          }
        }
        _normalizeComponentEncoding(components, protocol);
        if (options.reference !== "suffix" && components.scheme) {
          uriTokens.push(components.scheme);
          uriTokens.push(":");
        }
        var authority = _recomposeAuthority(components, options);
        if (authority !== void 0) {
          if (options.reference !== "suffix") {
            uriTokens.push("//");
          }
          uriTokens.push(authority);
          if (components.path && components.path.charAt(0) !== "/") {
            uriTokens.push("/");
          }
        }
        if (components.path !== void 0) {
          var s = components.path;
          if (!options.absolutePath && (!schemeHandler || !schemeHandler.absolutePath)) {
            s = removeDotSegments(s);
          }
          if (authority === void 0) {
            s = s.replace(/^\/\//, "/%2F");
          }
          uriTokens.push(s);
        }
        if (components.query !== void 0) {
          uriTokens.push("?");
          uriTokens.push(components.query);
        }
        if (components.fragment !== void 0) {
          uriTokens.push("#");
          uriTokens.push(components.fragment);
        }
        return uriTokens.join("");
      }
      function resolveComponents(base2, relative) {
        var options = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : {};
        var skipNormalization = arguments[3];
        var target = {};
        if (!skipNormalization) {
          base2 = parse(serialize(base2, options), options);
          relative = parse(serialize(relative, options), options);
        }
        options = options || {};
        if (!options.tolerant && relative.scheme) {
          target.scheme = relative.scheme;
          target.userinfo = relative.userinfo;
          target.host = relative.host;
          target.port = relative.port;
          target.path = removeDotSegments(relative.path || "");
          target.query = relative.query;
        } else {
          if (relative.userinfo !== void 0 || relative.host !== void 0 || relative.port !== void 0) {
            target.userinfo = relative.userinfo;
            target.host = relative.host;
            target.port = relative.port;
            target.path = removeDotSegments(relative.path || "");
            target.query = relative.query;
          } else {
            if (!relative.path) {
              target.path = base2.path;
              if (relative.query !== void 0) {
                target.query = relative.query;
              } else {
                target.query = base2.query;
              }
            } else {
              if (relative.path.charAt(0) === "/") {
                target.path = removeDotSegments(relative.path);
              } else {
                if ((base2.userinfo !== void 0 || base2.host !== void 0 || base2.port !== void 0) && !base2.path) {
                  target.path = "/" + relative.path;
                } else if (!base2.path) {
                  target.path = relative.path;
                } else {
                  target.path = base2.path.slice(0, base2.path.lastIndexOf("/") + 1) + relative.path;
                }
                target.path = removeDotSegments(target.path);
              }
              target.query = relative.query;
            }
            target.userinfo = base2.userinfo;
            target.host = base2.host;
            target.port = base2.port;
          }
          target.scheme = base2.scheme;
        }
        target.fragment = relative.fragment;
        return target;
      }
      function resolve2(baseURI, relativeURI, options) {
        var schemelessOptions = assign({ scheme: "null" }, options);
        return serialize(resolveComponents(parse(baseURI, schemelessOptions), parse(relativeURI, schemelessOptions), schemelessOptions, true), schemelessOptions);
      }
      function normalize(uri, options) {
        if (typeof uri === "string") {
          uri = serialize(parse(uri, options), options);
        } else if (typeOf(uri) === "object") {
          uri = parse(serialize(uri, options), options);
        }
        return uri;
      }
      function equal(uriA, uriB, options) {
        if (typeof uriA === "string") {
          uriA = serialize(parse(uriA, options), options);
        } else if (typeOf(uriA) === "object") {
          uriA = serialize(uriA, options);
        }
        if (typeof uriB === "string") {
          uriB = serialize(parse(uriB, options), options);
        } else if (typeOf(uriB) === "object") {
          uriB = serialize(uriB, options);
        }
        return uriA === uriB;
      }
      function escapeComponent(str, options) {
        return str && str.toString().replace(!options || !options.iri ? URI_PROTOCOL.ESCAPE : IRI_PROTOCOL.ESCAPE, pctEncChar);
      }
      function unescapeComponent(str, options) {
        return str && str.toString().replace(!options || !options.iri ? URI_PROTOCOL.PCT_ENCODED : IRI_PROTOCOL.PCT_ENCODED, pctDecChars);
      }
      var handler = {
        scheme: "http",
        domainHost: true,
        parse: function parse2(components, options) {
          if (!components.host) {
            components.error = components.error || "HTTP URIs must have a host.";
          }
          return components;
        },
        serialize: function serialize2(components, options) {
          var secure = String(components.scheme).toLowerCase() === "https";
          if (components.port === (secure ? 443 : 80) || components.port === "") {
            components.port = void 0;
          }
          if (!components.path) {
            components.path = "/";
          }
          return components;
        }
      };
      var handler$1 = {
        scheme: "https",
        domainHost: handler.domainHost,
        parse: handler.parse,
        serialize: handler.serialize
      };
      function isSecure(wsComponents) {
        return typeof wsComponents.secure === "boolean" ? wsComponents.secure : String(wsComponents.scheme).toLowerCase() === "wss";
      }
      var handler$2 = {
        scheme: "ws",
        domainHost: true,
        parse: function parse2(components, options) {
          var wsComponents = components;
          wsComponents.secure = isSecure(wsComponents);
          wsComponents.resourceName = (wsComponents.path || "/") + (wsComponents.query ? "?" + wsComponents.query : "");
          wsComponents.path = void 0;
          wsComponents.query = void 0;
          return wsComponents;
        },
        serialize: function serialize2(wsComponents, options) {
          if (wsComponents.port === (isSecure(wsComponents) ? 443 : 80) || wsComponents.port === "") {
            wsComponents.port = void 0;
          }
          if (typeof wsComponents.secure === "boolean") {
            wsComponents.scheme = wsComponents.secure ? "wss" : "ws";
            wsComponents.secure = void 0;
          }
          if (wsComponents.resourceName) {
            var _wsComponents$resourc = wsComponents.resourceName.split("?"), _wsComponents$resourc2 = slicedToArray(_wsComponents$resourc, 2), path = _wsComponents$resourc2[0], query = _wsComponents$resourc2[1];
            wsComponents.path = path && path !== "/" ? path : void 0;
            wsComponents.query = query;
            wsComponents.resourceName = void 0;
          }
          wsComponents.fragment = void 0;
          return wsComponents;
        }
      };
      var handler$3 = {
        scheme: "wss",
        domainHost: handler$2.domainHost,
        parse: handler$2.parse,
        serialize: handler$2.serialize
      };
      var O = {};
      var isIRI = true;
      var UNRESERVED$$ = "[A-Za-z0-9\\-\\.\\_\\~" + (isIRI ? "\\xA0-\\u200D\\u2010-\\u2029\\u202F-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFEF" : "") + "]";
      var HEXDIG$$ = "[0-9A-Fa-f]";
      var PCT_ENCODED$ = subexp(subexp("%[EFef]" + HEXDIG$$ + "%" + HEXDIG$$ + HEXDIG$$ + "%" + HEXDIG$$ + HEXDIG$$) + "|" + subexp("%[89A-Fa-f]" + HEXDIG$$ + "%" + HEXDIG$$ + HEXDIG$$) + "|" + subexp("%" + HEXDIG$$ + HEXDIG$$));
      var ATEXT$$ = "[A-Za-z0-9\\!\\$\\%\\'\\*\\+\\-\\^\\_\\`\\{\\|\\}\\~]";
      var QTEXT$$ = "[\\!\\$\\%\\'\\(\\)\\*\\+\\,\\-\\.0-9\\<\\>A-Z\\x5E-\\x7E]";
      var VCHAR$$ = merge(QTEXT$$, '[\\"\\\\]');
      var SOME_DELIMS$$ = "[\\!\\$\\'\\(\\)\\*\\+\\,\\;\\:\\@]";
      var UNRESERVED = new RegExp(UNRESERVED$$, "g");
      var PCT_ENCODED = new RegExp(PCT_ENCODED$, "g");
      var NOT_LOCAL_PART = new RegExp(merge("[^]", ATEXT$$, "[\\.]", '[\\"]', VCHAR$$), "g");
      var NOT_HFNAME = new RegExp(merge("[^]", UNRESERVED$$, SOME_DELIMS$$), "g");
      var NOT_HFVALUE = NOT_HFNAME;
      function decodeUnreserved(str) {
        var decStr = pctDecChars(str);
        return !decStr.match(UNRESERVED) ? str : decStr;
      }
      var handler$4 = {
        scheme: "mailto",
        parse: function parse$$1(components, options) {
          var mailtoComponents = components;
          var to = mailtoComponents.to = mailtoComponents.path ? mailtoComponents.path.split(",") : [];
          mailtoComponents.path = void 0;
          if (mailtoComponents.query) {
            var unknownHeaders = false;
            var headers = {};
            var hfields = mailtoComponents.query.split("&");
            for (var x = 0, xl = hfields.length; x < xl; ++x) {
              var hfield = hfields[x].split("=");
              switch (hfield[0]) {
                case "to":
                  var toAddrs = hfield[1].split(",");
                  for (var _x = 0, _xl = toAddrs.length; _x < _xl; ++_x) {
                    to.push(toAddrs[_x]);
                  }
                  break;
                case "subject":
                  mailtoComponents.subject = unescapeComponent(hfield[1], options);
                  break;
                case "body":
                  mailtoComponents.body = unescapeComponent(hfield[1], options);
                  break;
                default:
                  unknownHeaders = true;
                  headers[unescapeComponent(hfield[0], options)] = unescapeComponent(hfield[1], options);
                  break;
              }
            }
            if (unknownHeaders) mailtoComponents.headers = headers;
          }
          mailtoComponents.query = void 0;
          for (var _x2 = 0, _xl2 = to.length; _x2 < _xl2; ++_x2) {
            var addr = to[_x2].split("@");
            addr[0] = unescapeComponent(addr[0]);
            if (!options.unicodeSupport) {
              try {
                addr[1] = punycode.toASCII(unescapeComponent(addr[1], options).toLowerCase());
              } catch (e2) {
                mailtoComponents.error = mailtoComponents.error || "Email address's domain name can not be converted to ASCII via punycode: " + e2;
              }
            } else {
              addr[1] = unescapeComponent(addr[1], options).toLowerCase();
            }
            to[_x2] = addr.join("@");
          }
          return mailtoComponents;
        },
        serialize: function serialize$$1(mailtoComponents, options) {
          var components = mailtoComponents;
          var to = toArray(mailtoComponents.to);
          if (to) {
            for (var x = 0, xl = to.length; x < xl; ++x) {
              var toAddr = String(to[x]);
              var atIdx = toAddr.lastIndexOf("@");
              var localPart = toAddr.slice(0, atIdx).replace(PCT_ENCODED, decodeUnreserved).replace(PCT_ENCODED, toUpperCase).replace(NOT_LOCAL_PART, pctEncChar);
              var domain = toAddr.slice(atIdx + 1);
              try {
                domain = !options.iri ? punycode.toASCII(unescapeComponent(domain, options).toLowerCase()) : punycode.toUnicode(domain);
              } catch (e2) {
                components.error = components.error || "Email address's domain name can not be converted to " + (!options.iri ? "ASCII" : "Unicode") + " via punycode: " + e2;
              }
              to[x] = localPart + "@" + domain;
            }
            components.path = to.join(",");
          }
          var headers = mailtoComponents.headers = mailtoComponents.headers || {};
          if (mailtoComponents.subject) headers["subject"] = mailtoComponents.subject;
          if (mailtoComponents.body) headers["body"] = mailtoComponents.body;
          var fields = [];
          for (var name in headers) {
            if (headers[name] !== O[name]) {
              fields.push(name.replace(PCT_ENCODED, decodeUnreserved).replace(PCT_ENCODED, toUpperCase).replace(NOT_HFNAME, pctEncChar) + "=" + headers[name].replace(PCT_ENCODED, decodeUnreserved).replace(PCT_ENCODED, toUpperCase).replace(NOT_HFVALUE, pctEncChar));
            }
          }
          if (fields.length) {
            components.query = fields.join("&");
          }
          return components;
        }
      };
      var URN_PARSE = /^([^\:]+)\:(.*)/;
      var handler$5 = {
        scheme: "urn",
        parse: function parse$$1(components, options) {
          var matches = components.path && components.path.match(URN_PARSE);
          var urnComponents = components;
          if (matches) {
            var scheme = options.scheme || urnComponents.scheme || "urn";
            var nid = matches[1].toLowerCase();
            var nss = matches[2];
            var urnScheme = scheme + ":" + (options.nid || nid);
            var schemeHandler = SCHEMES[urnScheme];
            urnComponents.nid = nid;
            urnComponents.nss = nss;
            urnComponents.path = void 0;
            if (schemeHandler) {
              urnComponents = schemeHandler.parse(urnComponents, options);
            }
          } else {
            urnComponents.error = urnComponents.error || "URN can not be parsed.";
          }
          return urnComponents;
        },
        serialize: function serialize$$1(urnComponents, options) {
          var scheme = options.scheme || urnComponents.scheme || "urn";
          var nid = urnComponents.nid;
          var urnScheme = scheme + ":" + (options.nid || nid);
          var schemeHandler = SCHEMES[urnScheme];
          if (schemeHandler) {
            urnComponents = schemeHandler.serialize(urnComponents, options);
          }
          var uriComponents = urnComponents;
          var nss = urnComponents.nss;
          uriComponents.path = (nid || options.nid) + ":" + nss;
          return uriComponents;
        }
      };
      var UUID = /^[0-9A-Fa-f]{8}(?:\-[0-9A-Fa-f]{4}){3}\-[0-9A-Fa-f]{12}$/;
      var handler$6 = {
        scheme: "urn:uuid",
        parse: function parse2(urnComponents, options) {
          var uuidComponents = urnComponents;
          uuidComponents.uuid = uuidComponents.nss;
          uuidComponents.nss = void 0;
          if (!options.tolerant && (!uuidComponents.uuid || !uuidComponents.uuid.match(UUID))) {
            uuidComponents.error = uuidComponents.error || "UUID is not valid.";
          }
          return uuidComponents;
        },
        serialize: function serialize2(uuidComponents, options) {
          var urnComponents = uuidComponents;
          urnComponents.nss = (uuidComponents.uuid || "").toLowerCase();
          return urnComponents;
        }
      };
      SCHEMES[handler.scheme] = handler;
      SCHEMES[handler$1.scheme] = handler$1;
      SCHEMES[handler$2.scheme] = handler$2;
      SCHEMES[handler$3.scheme] = handler$3;
      SCHEMES[handler$4.scheme] = handler$4;
      SCHEMES[handler$5.scheme] = handler$5;
      SCHEMES[handler$6.scheme] = handler$6;
      exports2.SCHEMES = SCHEMES;
      exports2.pctEncChar = pctEncChar;
      exports2.pctDecChars = pctDecChars;
      exports2.parse = parse;
      exports2.removeDotSegments = removeDotSegments;
      exports2.serialize = serialize;
      exports2.resolveComponents = resolveComponents;
      exports2.resolve = resolve2;
      exports2.normalize = normalize;
      exports2.equal = equal;
      exports2.escapeComponent = escapeComponent;
      exports2.unescapeComponent = unescapeComponent;
      Object.defineProperty(exports2, "__esModule", { value: true });
    });
  }
});

// node_modules/fast-deep-equal/index.js
var require_fast_deep_equal = __commonJS({
  "node_modules/fast-deep-equal/index.js"(exports, module) {
    "use strict";
    module.exports = function equal(a, b) {
      if (a === b) return true;
      if (a && b && typeof a == "object" && typeof b == "object") {
        if (a.constructor !== b.constructor) return false;
        var length, i, keys;
        if (Array.isArray(a)) {
          length = a.length;
          if (length != b.length) return false;
          for (i = length; i-- !== 0; )
            if (!equal(a[i], b[i])) return false;
          return true;
        }
        if (a.constructor === RegExp) return a.source === b.source && a.flags === b.flags;
        if (a.valueOf !== Object.prototype.valueOf) return a.valueOf() === b.valueOf();
        if (a.toString !== Object.prototype.toString) return a.toString() === b.toString();
        keys = Object.keys(a);
        length = keys.length;
        if (length !== Object.keys(b).length) return false;
        for (i = length; i-- !== 0; )
          if (!Object.prototype.hasOwnProperty.call(b, keys[i])) return false;
        for (i = length; i-- !== 0; ) {
          var key = keys[i];
          if (!equal(a[key], b[key])) return false;
        }
        return true;
      }
      return a !== a && b !== b;
    };
  }
});

// node_modules/ajv/lib/compile/ucs2length.js
var require_ucs2length = __commonJS({
  "node_modules/ajv/lib/compile/ucs2length.js"(exports, module) {
    "use strict";
    module.exports = function ucs2length(str) {
      var length = 0, len = str.length, pos = 0, value;
      while (pos < len) {
        length++;
        value = str.charCodeAt(pos++);
        if (value >= 55296 && value <= 56319 && pos < len) {
          value = str.charCodeAt(pos);
          if ((value & 64512) == 56320) pos++;
        }
      }
      return length;
    };
  }
});

// node_modules/ajv/lib/compile/util.js
var require_util = __commonJS({
  "node_modules/ajv/lib/compile/util.js"(exports, module) {
    "use strict";
    module.exports = {
      copy,
      checkDataType,
      checkDataTypes,
      coerceToTypes,
      toHash,
      getProperty,
      escapeQuotes,
      equal: require_fast_deep_equal(),
      ucs2length: require_ucs2length(),
      varOccurences,
      varReplace,
      schemaHasRules,
      schemaHasRulesExcept,
      schemaUnknownRules,
      toQuotedString,
      getPathExpr,
      getPath,
      getData,
      unescapeFragment,
      unescapeJsonPointer,
      escapeFragment,
      escapeJsonPointer
    };
    function copy(o, to) {
      to = to || {};
      for (var key in o) to[key] = o[key];
      return to;
    }
    function checkDataType(dataType, data, strictNumbers, negate) {
      var EQUAL = negate ? " !== " : " === ", AND = negate ? " || " : " && ", OK2 = negate ? "!" : "", NOT = negate ? "" : "!";
      switch (dataType) {
        case "null":
          return data + EQUAL + "null";
        case "array":
          return OK2 + "Array.isArray(" + data + ")";
        case "object":
          return "(" + OK2 + data + AND + "typeof " + data + EQUAL + '"object"' + AND + NOT + "Array.isArray(" + data + "))";
        case "integer":
          return "(typeof " + data + EQUAL + '"number"' + AND + NOT + "(" + data + " % 1)" + AND + data + EQUAL + data + (strictNumbers ? AND + OK2 + "isFinite(" + data + ")" : "") + ")";
        case "number":
          return "(typeof " + data + EQUAL + '"' + dataType + '"' + (strictNumbers ? AND + OK2 + "isFinite(" + data + ")" : "") + ")";
        default:
          return "typeof " + data + EQUAL + '"' + dataType + '"';
      }
    }
    function checkDataTypes(dataTypes, data, strictNumbers) {
      switch (dataTypes.length) {
        case 1:
          return checkDataType(dataTypes[0], data, strictNumbers, true);
        default:
          var code = "";
          var types = toHash(dataTypes);
          if (types.array && types.object) {
            code = types.null ? "(" : "(!" + data + " || ";
            code += "typeof " + data + ' !== "object")';
            delete types.null;
            delete types.array;
            delete types.object;
          }
          if (types.number) delete types.integer;
          for (var t in types)
            code += (code ? " && " : "") + checkDataType(t, data, strictNumbers, true);
          return code;
      }
    }
    var COERCE_TO_TYPES = toHash(["string", "number", "integer", "boolean", "null"]);
    function coerceToTypes(optionCoerceTypes, dataTypes) {
      if (Array.isArray(dataTypes)) {
        var types = [];
        for (var i = 0; i < dataTypes.length; i++) {
          var t = dataTypes[i];
          if (COERCE_TO_TYPES[t]) types[types.length] = t;
          else if (optionCoerceTypes === "array" && t === "array") types[types.length] = t;
        }
        if (types.length) return types;
      } else if (COERCE_TO_TYPES[dataTypes]) {
        return [dataTypes];
      } else if (optionCoerceTypes === "array" && dataTypes === "array") {
        return ["array"];
      }
    }
    function toHash(arr) {
      var hash = {};
      for (var i = 0; i < arr.length; i++) hash[arr[i]] = true;
      return hash;
    }
    var IDENTIFIER = /^[a-z$_][a-z$_0-9]*$/i;
    var SINGLE_QUOTE = /'|\\/g;
    function getProperty(key) {
      return typeof key == "number" ? "[" + key + "]" : IDENTIFIER.test(key) ? "." + key : "['" + escapeQuotes(key) + "']";
    }
    function escapeQuotes(str) {
      return str.replace(SINGLE_QUOTE, "\\$&").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\f/g, "\\f").replace(/\t/g, "\\t");
    }
    function varOccurences(str, dataVar) {
      dataVar += "[^0-9]";
      var matches = str.match(new RegExp(dataVar, "g"));
      return matches ? matches.length : 0;
    }
    function varReplace(str, dataVar, expr) {
      dataVar += "([^0-9])";
      expr = expr.replace(/\$/g, "$$$$");
      return str.replace(new RegExp(dataVar, "g"), expr + "$1");
    }
    function schemaHasRules(schema, rules) {
      if (typeof schema == "boolean") return !schema;
      for (var key in schema) if (rules[key]) return true;
    }
    function schemaHasRulesExcept(schema, rules, exceptKeyword) {
      if (typeof schema == "boolean") return !schema && exceptKeyword != "not";
      for (var key in schema) if (key != exceptKeyword && rules[key]) return true;
    }
    function schemaUnknownRules(schema, rules) {
      if (typeof schema == "boolean") return;
      for (var key in schema) if (!rules[key]) return key;
    }
    function toQuotedString(str) {
      return "'" + escapeQuotes(str) + "'";
    }
    function getPathExpr(currentPath, expr, jsonPointers, isNumber) {
      var path = jsonPointers ? "'/' + " + expr + (isNumber ? "" : ".replace(/~/g, '~0').replace(/\\//g, '~1')") : isNumber ? "'[' + " + expr + " + ']'" : "'[\\'' + " + expr + " + '\\']'";
      return joinPaths(currentPath, path);
    }
    function getPath(currentPath, prop, jsonPointers) {
      var path = jsonPointers ? toQuotedString("/" + escapeJsonPointer(prop)) : toQuotedString(getProperty(prop));
      return joinPaths(currentPath, path);
    }
    var JSON_POINTER = /^\/(?:[^~]|~0|~1)*$/;
    var RELATIVE_JSON_POINTER = /^([0-9]+)(#|\/(?:[^~]|~0|~1)*)?$/;
    function getData($data, lvl, paths) {
      var up, jsonPointer, data, matches;
      if ($data === "") return "rootData";
      if ($data[0] == "/") {
        if (!JSON_POINTER.test($data)) throw new Error("Invalid JSON-pointer: " + $data);
        jsonPointer = $data;
        data = "rootData";
      } else {
        matches = $data.match(RELATIVE_JSON_POINTER);
        if (!matches) throw new Error("Invalid JSON-pointer: " + $data);
        up = +matches[1];
        jsonPointer = matches[2];
        if (jsonPointer == "#") {
          if (up >= lvl) throw new Error("Cannot access property/index " + up + " levels up, current level is " + lvl);
          return paths[lvl - up];
        }
        if (up > lvl) throw new Error("Cannot access data " + up + " levels up, current level is " + lvl);
        data = "data" + (lvl - up || "");
        if (!jsonPointer) return data;
      }
      var expr = data;
      var segments = jsonPointer.split("/");
      for (var i = 0; i < segments.length; i++) {
        var segment = segments[i];
        if (segment) {
          data += getProperty(unescapeJsonPointer(segment));
          expr += " && " + data;
        }
      }
      return expr;
    }
    function joinPaths(a, b) {
      if (a == '""') return b;
      return (a + " + " + b).replace(/([^\\])' \+ '/g, "$1");
    }
    function unescapeFragment(str) {
      return unescapeJsonPointer(decodeURIComponent(str));
    }
    function escapeFragment(str) {
      return encodeURIComponent(escapeJsonPointer(str));
    }
    function escapeJsonPointer(str) {
      return str.replace(/~/g, "~0").replace(/\//g, "~1");
    }
    function unescapeJsonPointer(str) {
      return str.replace(/~1/g, "/").replace(/~0/g, "~");
    }
  }
});

// node_modules/ajv/lib/compile/schema_obj.js
var require_schema_obj = __commonJS({
  "node_modules/ajv/lib/compile/schema_obj.js"(exports, module) {
    "use strict";
    var util2 = require_util();
    module.exports = SchemaObject;
    function SchemaObject(obj) {
      util2.copy(obj, this);
    }
  }
});

// node_modules/json-schema-traverse/index.js
var require_json_schema_traverse = __commonJS({
  "node_modules/json-schema-traverse/index.js"(exports, module) {
    "use strict";
    var traverse = module.exports = function(schema, opts, cb) {
      if (typeof opts == "function") {
        cb = opts;
        opts = {};
      }
      cb = opts.cb || cb;
      var pre = typeof cb == "function" ? cb : cb.pre || function() {
      };
      var post = cb.post || function() {
      };
      _traverse(opts, pre, post, schema, "", schema);
    };
    traverse.keywords = {
      additionalItems: true,
      items: true,
      contains: true,
      additionalProperties: true,
      propertyNames: true,
      not: true
    };
    traverse.arrayKeywords = {
      items: true,
      allOf: true,
      anyOf: true,
      oneOf: true
    };
    traverse.propsKeywords = {
      definitions: true,
      properties: true,
      patternProperties: true,
      dependencies: true
    };
    traverse.skipKeywords = {
      default: true,
      enum: true,
      const: true,
      required: true,
      maximum: true,
      minimum: true,
      exclusiveMaximum: true,
      exclusiveMinimum: true,
      multipleOf: true,
      maxLength: true,
      minLength: true,
      pattern: true,
      format: true,
      maxItems: true,
      minItems: true,
      uniqueItems: true,
      maxProperties: true,
      minProperties: true
    };
    function _traverse(opts, pre, post, schema, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex) {
      if (schema && typeof schema == "object" && !Array.isArray(schema)) {
        pre(schema, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex);
        for (var key in schema) {
          var sch = schema[key];
          if (Array.isArray(sch)) {
            if (key in traverse.arrayKeywords) {
              for (var i = 0; i < sch.length; i++)
                _traverse(opts, pre, post, sch[i], jsonPtr + "/" + key + "/" + i, rootSchema, jsonPtr, key, schema, i);
            }
          } else if (key in traverse.propsKeywords) {
            if (sch && typeof sch == "object") {
              for (var prop in sch)
                _traverse(opts, pre, post, sch[prop], jsonPtr + "/" + key + "/" + escapeJsonPtr(prop), rootSchema, jsonPtr, key, schema, prop);
            }
          } else if (key in traverse.keywords || opts.allKeys && !(key in traverse.skipKeywords)) {
            _traverse(opts, pre, post, sch, jsonPtr + "/" + key, rootSchema, jsonPtr, key, schema);
          }
        }
        post(schema, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex);
      }
    }
    function escapeJsonPtr(str) {
      return str.replace(/~/g, "~0").replace(/\//g, "~1");
    }
  }
});

// node_modules/ajv/lib/compile/resolve.js
var require_resolve = __commonJS({
  "node_modules/ajv/lib/compile/resolve.js"(exports, module) {
    "use strict";
    var URI = require_uri_all();
    var equal = require_fast_deep_equal();
    var util2 = require_util();
    var SchemaObject = require_schema_obj();
    var traverse = require_json_schema_traverse();
    module.exports = resolve2;
    resolve2.normalizeId = normalizeId;
    resolve2.fullPath = getFullPath;
    resolve2.url = resolveUrl;
    resolve2.ids = resolveIds;
    resolve2.inlineRef = inlineRef;
    resolve2.schema = resolveSchema;
    function resolve2(compile, root, ref) {
      var refVal = this._refs[ref];
      if (typeof refVal == "string") {
        if (this._refs[refVal]) refVal = this._refs[refVal];
        else return resolve2.call(this, compile, root, refVal);
      }
      refVal = refVal || this._schemas[ref];
      if (refVal instanceof SchemaObject) {
        return inlineRef(refVal.schema, this._opts.inlineRefs) ? refVal.schema : refVal.validate || this._compile(refVal);
      }
      var res = resolveSchema.call(this, root, ref);
      var schema, v, baseId;
      if (res) {
        schema = res.schema;
        root = res.root;
        baseId = res.baseId;
      }
      if (schema instanceof SchemaObject) {
        v = schema.validate || compile.call(this, schema.schema, root, void 0, baseId);
      } else if (schema !== void 0) {
        v = inlineRef(schema, this._opts.inlineRefs) ? schema : compile.call(this, schema, root, void 0, baseId);
      }
      return v;
    }
    function resolveSchema(root, ref) {
      var p = URI.parse(ref), refPath = _getFullPath(p), baseId = getFullPath(this._getId(root.schema));
      if (Object.keys(root.schema).length === 0 || refPath !== baseId) {
        var id = normalizeId(refPath);
        var refVal = this._refs[id];
        if (typeof refVal == "string") {
          return resolveRecursive.call(this, root, refVal, p);
        } else if (refVal instanceof SchemaObject) {
          if (!refVal.validate) this._compile(refVal);
          root = refVal;
        } else {
          refVal = this._schemas[id];
          if (refVal instanceof SchemaObject) {
            if (!refVal.validate) this._compile(refVal);
            if (id == normalizeId(ref))
              return { schema: refVal, root, baseId };
            root = refVal;
          } else {
            return;
          }
        }
        if (!root.schema) return;
        baseId = getFullPath(this._getId(root.schema));
      }
      return getJsonPointer.call(this, p, baseId, root.schema, root);
    }
    function resolveRecursive(root, ref, parsedRef) {
      var res = resolveSchema.call(this, root, ref);
      if (res) {
        var schema = res.schema;
        var baseId = res.baseId;
        root = res.root;
        var id = this._getId(schema);
        if (id) baseId = resolveUrl(baseId, id);
        return getJsonPointer.call(this, parsedRef, baseId, schema, root);
      }
    }
    var PREVENT_SCOPE_CHANGE = util2.toHash(["properties", "patternProperties", "enum", "dependencies", "definitions"]);
    function getJsonPointer(parsedRef, baseId, schema, root) {
      parsedRef.fragment = parsedRef.fragment || "";
      if (parsedRef.fragment.slice(0, 1) != "/") return;
      var parts = parsedRef.fragment.split("/");
      for (var i = 1; i < parts.length; i++) {
        var part = parts[i];
        if (part) {
          part = util2.unescapeFragment(part);
          schema = schema[part];
          if (schema === void 0) break;
          var id;
          if (!PREVENT_SCOPE_CHANGE[part]) {
            id = this._getId(schema);
            if (id) baseId = resolveUrl(baseId, id);
            if (schema.$ref) {
              var $ref = resolveUrl(baseId, schema.$ref);
              var res = resolveSchema.call(this, root, $ref);
              if (res) {
                schema = res.schema;
                root = res.root;
                baseId = res.baseId;
              }
            }
          }
        }
      }
      if (schema !== void 0 && schema !== root.schema)
        return { schema, root, baseId };
    }
    var SIMPLE_INLINED = util2.toHash([
      "type",
      "format",
      "pattern",
      "maxLength",
      "minLength",
      "maxProperties",
      "minProperties",
      "maxItems",
      "minItems",
      "maximum",
      "minimum",
      "uniqueItems",
      "multipleOf",
      "required",
      "enum"
    ]);
    function inlineRef(schema, limit) {
      if (limit === false) return false;
      if (limit === void 0 || limit === true) return checkNoRef(schema);
      else if (limit) return countKeys(schema) <= limit;
    }
    function checkNoRef(schema) {
      var item;
      if (Array.isArray(schema)) {
        for (var i = 0; i < schema.length; i++) {
          item = schema[i];
          if (typeof item == "object" && !checkNoRef(item)) return false;
        }
      } else {
        for (var key in schema) {
          if (key == "$ref") return false;
          item = schema[key];
          if (typeof item == "object" && !checkNoRef(item)) return false;
        }
      }
      return true;
    }
    function countKeys(schema) {
      var count = 0, item;
      if (Array.isArray(schema)) {
        for (var i = 0; i < schema.length; i++) {
          item = schema[i];
          if (typeof item == "object") count += countKeys(item);
          if (count == Infinity) return Infinity;
        }
      } else {
        for (var key in schema) {
          if (key == "$ref") return Infinity;
          if (SIMPLE_INLINED[key]) {
            count++;
          } else {
            item = schema[key];
            if (typeof item == "object") count += countKeys(item) + 1;
            if (count == Infinity) return Infinity;
          }
        }
      }
      return count;
    }
    function getFullPath(id, normalize) {
      if (normalize !== false) id = normalizeId(id);
      var p = URI.parse(id);
      return _getFullPath(p);
    }
    function _getFullPath(p) {
      return URI.serialize(p).split("#")[0] + "#";
    }
    var TRAILING_SLASH_HASH = /#\/?$/;
    function normalizeId(id) {
      return id ? id.replace(TRAILING_SLASH_HASH, "") : "";
    }
    function resolveUrl(baseId, id) {
      id = normalizeId(id);
      return URI.resolve(baseId, id);
    }
    function resolveIds(schema) {
      var schemaId = normalizeId(this._getId(schema));
      var baseIds = { "": schemaId };
      var fullPaths = { "": getFullPath(schemaId, false) };
      var localRefs = {};
      var self = this;
      traverse(schema, { allKeys: true }, function(sch, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex) {
        if (jsonPtr === "") return;
        var id = self._getId(sch);
        var baseId = baseIds[parentJsonPtr];
        var fullPath = fullPaths[parentJsonPtr] + "/" + parentKeyword;
        if (keyIndex !== void 0)
          fullPath += "/" + (typeof keyIndex == "number" ? keyIndex : util2.escapeFragment(keyIndex));
        if (typeof id == "string") {
          id = baseId = normalizeId(baseId ? URI.resolve(baseId, id) : id);
          var refVal = self._refs[id];
          if (typeof refVal == "string") refVal = self._refs[refVal];
          if (refVal && refVal.schema) {
            if (!equal(sch, refVal.schema))
              throw new Error('id "' + id + '" resolves to more than one schema');
          } else if (id != normalizeId(fullPath)) {
            if (id[0] == "#") {
              if (localRefs[id] && !equal(sch, localRefs[id]))
                throw new Error('id "' + id + '" resolves to more than one schema');
              localRefs[id] = sch;
            } else {
              self._refs[id] = fullPath;
            }
          }
        }
        baseIds[jsonPtr] = baseId;
        fullPaths[jsonPtr] = fullPath;
      });
      return localRefs;
    }
  }
});

// node_modules/ajv/lib/compile/error_classes.js
var require_error_classes = __commonJS({
  "node_modules/ajv/lib/compile/error_classes.js"(exports, module) {
    "use strict";
    var resolve2 = require_resolve();
    module.exports = {
      Validation: errorSubclass(ValidationError),
      MissingRef: errorSubclass(MissingRefError)
    };
    function ValidationError(errors) {
      this.message = "validation failed";
      this.errors = errors;
      this.ajv = this.validation = true;
    }
    MissingRefError.message = function(baseId, ref) {
      return "can't resolve reference " + ref + " from id " + baseId;
    };
    function MissingRefError(baseId, ref, message) {
      this.message = message || MissingRefError.message(baseId, ref);
      this.missingRef = resolve2.url(baseId, ref);
      this.missingSchema = resolve2.normalizeId(resolve2.fullPath(this.missingRef));
    }
    function errorSubclass(Subclass) {
      Subclass.prototype = Object.create(Error.prototype);
      Subclass.prototype.constructor = Subclass;
      return Subclass;
    }
  }
});

// node_modules/fast-json-stable-stringify/index.js
var require_fast_json_stable_stringify = __commonJS({
  "node_modules/fast-json-stable-stringify/index.js"(exports, module) {
    "use strict";
    module.exports = function(data, opts) {
      if (!opts) opts = {};
      if (typeof opts === "function") opts = { cmp: opts };
      var cycles = typeof opts.cycles === "boolean" ? opts.cycles : false;
      var cmp = opts.cmp && /* @__PURE__ */ function(f) {
        return function(node) {
          return function(a, b) {
            var aobj = { key: a, value: node[a] };
            var bobj = { key: b, value: node[b] };
            return f(aobj, bobj);
          };
        };
      }(opts.cmp);
      var seen = [];
      return function stringify(node) {
        if (node && node.toJSON && typeof node.toJSON === "function") {
          node = node.toJSON();
        }
        if (node === void 0) return;
        if (typeof node == "number") return isFinite(node) ? "" + node : "null";
        if (typeof node !== "object") return JSON.stringify(node);
        var i, out;
        if (Array.isArray(node)) {
          out = "[";
          for (i = 0; i < node.length; i++) {
            if (i) out += ",";
            out += stringify(node[i]) || "null";
          }
          return out + "]";
        }
        if (node === null) return "null";
        if (seen.indexOf(node) !== -1) {
          if (cycles) return JSON.stringify("__cycle__");
          throw new TypeError("Converting circular structure to JSON");
        }
        var seenIndex = seen.push(node) - 1;
        var keys = Object.keys(node).sort(cmp && cmp(node));
        out = "";
        for (i = 0; i < keys.length; i++) {
          var key = keys[i];
          var value = stringify(node[key]);
          if (!value) continue;
          if (out) out += ",";
          out += JSON.stringify(key) + ":" + value;
        }
        seen.splice(seenIndex, 1);
        return "{" + out + "}";
      }(data);
    };
  }
});

// node_modules/ajv/lib/dotjs/validate.js
var require_validate = __commonJS({
  "node_modules/ajv/lib/dotjs/validate.js"(exports, module) {
    "use strict";
    module.exports = function generate_validate(it, $keyword, $ruleType) {
      var out = "";
      var $async = it.schema.$async === true, $refKeywords = it.util.schemaHasRulesExcept(it.schema, it.RULES.all, "$ref"), $id = it.self._getId(it.schema);
      if (it.opts.strictKeywords) {
        var $unknownKwd = it.util.schemaUnknownRules(it.schema, it.RULES.keywords);
        if ($unknownKwd) {
          var $keywordsMsg = "unknown keyword: " + $unknownKwd;
          if (it.opts.strictKeywords === "log") it.logger.warn($keywordsMsg);
          else throw new Error($keywordsMsg);
        }
      }
      if (it.isTop) {
        out += " var validate = ";
        if ($async) {
          it.async = true;
          out += "async ";
        }
        out += "function(data, dataPath, parentData, parentDataProperty, rootData) { 'use strict'; ";
        if ($id && (it.opts.sourceCode || it.opts.processCode)) {
          out += " " + ("/*# sourceURL=" + $id + " */") + " ";
        }
      }
      if (typeof it.schema == "boolean" || !($refKeywords || it.schema.$ref)) {
        var $keyword = "false schema";
        var $lvl = it.level;
        var $dataLvl = it.dataLevel;
        var $schema = it.schema[$keyword];
        var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
        var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
        var $breakOnError = !it.opts.allErrors;
        var $errorKeyword;
        var $data = "data" + ($dataLvl || "");
        var $valid = "valid" + $lvl;
        if (it.schema === false) {
          if (it.isTop) {
            $breakOnError = true;
          } else {
            out += " var " + $valid + " = false; ";
          }
          var $$outStack = $$outStack || [];
          $$outStack.push(out);
          out = "";
          if (it.createErrors !== false) {
            out += " { keyword: '" + ($errorKeyword || "false schema") + "' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: {} ";
            if (it.opts.messages !== false) {
              out += " , message: 'boolean schema is false' ";
            }
            if (it.opts.verbose) {
              out += " , schema: false , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
            }
            out += " } ";
          } else {
            out += " {} ";
          }
          var __err = out;
          out = $$outStack.pop();
          if (!it.compositeRule && $breakOnError) {
            if (it.async) {
              out += " throw new ValidationError([" + __err + "]); ";
            } else {
              out += " validate.errors = [" + __err + "]; return false; ";
            }
          } else {
            out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
          }
        } else {
          if (it.isTop) {
            if ($async) {
              out += " return data; ";
            } else {
              out += " validate.errors = null; return true; ";
            }
          } else {
            out += " var " + $valid + " = true; ";
          }
        }
        if (it.isTop) {
          out += " }; return validate; ";
        }
        return out;
      }
      if (it.isTop) {
        var $top = it.isTop, $lvl = it.level = 0, $dataLvl = it.dataLevel = 0, $data = "data";
        it.rootId = it.resolve.fullPath(it.self._getId(it.root.schema));
        it.baseId = it.baseId || it.rootId;
        delete it.isTop;
        it.dataPathArr = [""];
        if (it.schema.default !== void 0 && it.opts.useDefaults && it.opts.strictDefaults) {
          var $defaultMsg = "default is ignored in the schema root";
          if (it.opts.strictDefaults === "log") it.logger.warn($defaultMsg);
          else throw new Error($defaultMsg);
        }
        out += " var vErrors = null; ";
        out += " var errors = 0;     ";
        out += " if (rootData === undefined) rootData = data; ";
      } else {
        var $lvl = it.level, $dataLvl = it.dataLevel, $data = "data" + ($dataLvl || "");
        if ($id) it.baseId = it.resolve.url(it.baseId, $id);
        if ($async && !it.async) throw new Error("async schema in sync schema");
        out += " var errs_" + $lvl + " = errors;";
      }
      var $valid = "valid" + $lvl, $breakOnError = !it.opts.allErrors, $closingBraces1 = "", $closingBraces2 = "";
      var $errorKeyword;
      var $typeSchema = it.schema.type, $typeIsArray = Array.isArray($typeSchema);
      if ($typeSchema && it.opts.nullable && it.schema.nullable === true) {
        if ($typeIsArray) {
          if ($typeSchema.indexOf("null") == -1) $typeSchema = $typeSchema.concat("null");
        } else if ($typeSchema != "null") {
          $typeSchema = [$typeSchema, "null"];
          $typeIsArray = true;
        }
      }
      if ($typeIsArray && $typeSchema.length == 1) {
        $typeSchema = $typeSchema[0];
        $typeIsArray = false;
      }
      if (it.schema.$ref && $refKeywords) {
        if (it.opts.extendRefs == "fail") {
          throw new Error('$ref: validation keywords used in schema at path "' + it.errSchemaPath + '" (see option extendRefs)');
        } else if (it.opts.extendRefs !== true) {
          $refKeywords = false;
          it.logger.warn('$ref: keywords ignored in schema at path "' + it.errSchemaPath + '"');
        }
      }
      if (it.schema.$comment && it.opts.$comment) {
        out += " " + it.RULES.all.$comment.code(it, "$comment");
      }
      if ($typeSchema) {
        if (it.opts.coerceTypes) {
          var $coerceToTypes = it.util.coerceToTypes(it.opts.coerceTypes, $typeSchema);
        }
        var $rulesGroup = it.RULES.types[$typeSchema];
        if ($coerceToTypes || $typeIsArray || $rulesGroup === true || $rulesGroup && !$shouldUseGroup($rulesGroup)) {
          var $schemaPath = it.schemaPath + ".type", $errSchemaPath = it.errSchemaPath + "/type";
          var $schemaPath = it.schemaPath + ".type", $errSchemaPath = it.errSchemaPath + "/type", $method = $typeIsArray ? "checkDataTypes" : "checkDataType";
          out += " if (" + it.util[$method]($typeSchema, $data, it.opts.strictNumbers, true) + ") { ";
          if ($coerceToTypes) {
            var $dataType = "dataType" + $lvl, $coerced = "coerced" + $lvl;
            out += " var " + $dataType + " = typeof " + $data + "; var " + $coerced + " = undefined; ";
            if (it.opts.coerceTypes == "array") {
              out += " if (" + $dataType + " == 'object' && Array.isArray(" + $data + ") && " + $data + ".length == 1) { " + $data + " = " + $data + "[0]; " + $dataType + " = typeof " + $data + "; if (" + it.util.checkDataType(it.schema.type, $data, it.opts.strictNumbers) + ") " + $coerced + " = " + $data + "; } ";
            }
            out += " if (" + $coerced + " !== undefined) ; ";
            var arr1 = $coerceToTypes;
            if (arr1) {
              var $type, $i = -1, l1 = arr1.length - 1;
              while ($i < l1) {
                $type = arr1[$i += 1];
                if ($type == "string") {
                  out += " else if (" + $dataType + " == 'number' || " + $dataType + " == 'boolean') " + $coerced + " = '' + " + $data + "; else if (" + $data + " === null) " + $coerced + " = ''; ";
                } else if ($type == "number" || $type == "integer") {
                  out += " else if (" + $dataType + " == 'boolean' || " + $data + " === null || (" + $dataType + " == 'string' && " + $data + " && " + $data + " == +" + $data + " ";
                  if ($type == "integer") {
                    out += " && !(" + $data + " % 1)";
                  }
                  out += ")) " + $coerced + " = +" + $data + "; ";
                } else if ($type == "boolean") {
                  out += " else if (" + $data + " === 'false' || " + $data + " === 0 || " + $data + " === null) " + $coerced + " = false; else if (" + $data + " === 'true' || " + $data + " === 1) " + $coerced + " = true; ";
                } else if ($type == "null") {
                  out += " else if (" + $data + " === '' || " + $data + " === 0 || " + $data + " === false) " + $coerced + " = null; ";
                } else if (it.opts.coerceTypes == "array" && $type == "array") {
                  out += " else if (" + $dataType + " == 'string' || " + $dataType + " == 'number' || " + $dataType + " == 'boolean' || " + $data + " == null) " + $coerced + " = [" + $data + "]; ";
                }
              }
            }
            out += " else {   ";
            var $$outStack = $$outStack || [];
            $$outStack.push(out);
            out = "";
            if (it.createErrors !== false) {
              out += " { keyword: '" + ($errorKeyword || "type") + "' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { type: '";
              if ($typeIsArray) {
                out += "" + $typeSchema.join(",");
              } else {
                out += "" + $typeSchema;
              }
              out += "' } ";
              if (it.opts.messages !== false) {
                out += " , message: 'should be ";
                if ($typeIsArray) {
                  out += "" + $typeSchema.join(",");
                } else {
                  out += "" + $typeSchema;
                }
                out += "' ";
              }
              if (it.opts.verbose) {
                out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
              }
              out += " } ";
            } else {
              out += " {} ";
            }
            var __err = out;
            out = $$outStack.pop();
            if (!it.compositeRule && $breakOnError) {
              if (it.async) {
                out += " throw new ValidationError([" + __err + "]); ";
              } else {
                out += " validate.errors = [" + __err + "]; return false; ";
              }
            } else {
              out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
            }
            out += " } if (" + $coerced + " !== undefined) {  ";
            var $parentData = $dataLvl ? "data" + ($dataLvl - 1 || "") : "parentData", $parentDataProperty = $dataLvl ? it.dataPathArr[$dataLvl] : "parentDataProperty";
            out += " " + $data + " = " + $coerced + "; ";
            if (!$dataLvl) {
              out += "if (" + $parentData + " !== undefined)";
            }
            out += " " + $parentData + "[" + $parentDataProperty + "] = " + $coerced + "; } ";
          } else {
            var $$outStack = $$outStack || [];
            $$outStack.push(out);
            out = "";
            if (it.createErrors !== false) {
              out += " { keyword: '" + ($errorKeyword || "type") + "' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { type: '";
              if ($typeIsArray) {
                out += "" + $typeSchema.join(",");
              } else {
                out += "" + $typeSchema;
              }
              out += "' } ";
              if (it.opts.messages !== false) {
                out += " , message: 'should be ";
                if ($typeIsArray) {
                  out += "" + $typeSchema.join(",");
                } else {
                  out += "" + $typeSchema;
                }
                out += "' ";
              }
              if (it.opts.verbose) {
                out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
              }
              out += " } ";
            } else {
              out += " {} ";
            }
            var __err = out;
            out = $$outStack.pop();
            if (!it.compositeRule && $breakOnError) {
              if (it.async) {
                out += " throw new ValidationError([" + __err + "]); ";
              } else {
                out += " validate.errors = [" + __err + "]; return false; ";
              }
            } else {
              out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
            }
          }
          out += " } ";
        }
      }
      if (it.schema.$ref && !$refKeywords) {
        out += " " + it.RULES.all.$ref.code(it, "$ref") + " ";
        if ($breakOnError) {
          out += " } if (errors === ";
          if ($top) {
            out += "0";
          } else {
            out += "errs_" + $lvl;
          }
          out += ") { ";
          $closingBraces2 += "}";
        }
      } else {
        var arr2 = it.RULES;
        if (arr2) {
          var $rulesGroup, i2 = -1, l2 = arr2.length - 1;
          while (i2 < l2) {
            $rulesGroup = arr2[i2 += 1];
            if ($shouldUseGroup($rulesGroup)) {
              if ($rulesGroup.type) {
                out += " if (" + it.util.checkDataType($rulesGroup.type, $data, it.opts.strictNumbers) + ") { ";
              }
              if (it.opts.useDefaults) {
                if ($rulesGroup.type == "object" && it.schema.properties) {
                  var $schema = it.schema.properties, $schemaKeys = Object.keys($schema);
                  var arr3 = $schemaKeys;
                  if (arr3) {
                    var $propertyKey, i3 = -1, l3 = arr3.length - 1;
                    while (i3 < l3) {
                      $propertyKey = arr3[i3 += 1];
                      var $sch = $schema[$propertyKey];
                      if ($sch.default !== void 0) {
                        var $passData = $data + it.util.getProperty($propertyKey);
                        if (it.compositeRule) {
                          if (it.opts.strictDefaults) {
                            var $defaultMsg = "default is ignored for: " + $passData;
                            if (it.opts.strictDefaults === "log") it.logger.warn($defaultMsg);
                            else throw new Error($defaultMsg);
                          }
                        } else {
                          out += " if (" + $passData + " === undefined ";
                          if (it.opts.useDefaults == "empty") {
                            out += " || " + $passData + " === null || " + $passData + " === '' ";
                          }
                          out += " ) " + $passData + " = ";
                          if (it.opts.useDefaults == "shared") {
                            out += " " + it.useDefault($sch.default) + " ";
                          } else {
                            out += " " + JSON.stringify($sch.default) + " ";
                          }
                          out += "; ";
                        }
                      }
                    }
                  }
                } else if ($rulesGroup.type == "array" && Array.isArray(it.schema.items)) {
                  var arr4 = it.schema.items;
                  if (arr4) {
                    var $sch, $i = -1, l4 = arr4.length - 1;
                    while ($i < l4) {
                      $sch = arr4[$i += 1];
                      if ($sch.default !== void 0) {
                        var $passData = $data + "[" + $i + "]";
                        if (it.compositeRule) {
                          if (it.opts.strictDefaults) {
                            var $defaultMsg = "default is ignored for: " + $passData;
                            if (it.opts.strictDefaults === "log") it.logger.warn($defaultMsg);
                            else throw new Error($defaultMsg);
                          }
                        } else {
                          out += " if (" + $passData + " === undefined ";
                          if (it.opts.useDefaults == "empty") {
                            out += " || " + $passData + " === null || " + $passData + " === '' ";
                          }
                          out += " ) " + $passData + " = ";
                          if (it.opts.useDefaults == "shared") {
                            out += " " + it.useDefault($sch.default) + " ";
                          } else {
                            out += " " + JSON.stringify($sch.default) + " ";
                          }
                          out += "; ";
                        }
                      }
                    }
                  }
                }
              }
              var arr5 = $rulesGroup.rules;
              if (arr5) {
                var $rule, i5 = -1, l5 = arr5.length - 1;
                while (i5 < l5) {
                  $rule = arr5[i5 += 1];
                  if ($shouldUseRule($rule)) {
                    var $code = $rule.code(it, $rule.keyword, $rulesGroup.type);
                    if ($code) {
                      out += " " + $code + " ";
                      if ($breakOnError) {
                        $closingBraces1 += "}";
                      }
                    }
                  }
                }
              }
              if ($breakOnError) {
                out += " " + $closingBraces1 + " ";
                $closingBraces1 = "";
              }
              if ($rulesGroup.type) {
                out += " } ";
                if ($typeSchema && $typeSchema === $rulesGroup.type && !$coerceToTypes) {
                  out += " else { ";
                  var $schemaPath = it.schemaPath + ".type", $errSchemaPath = it.errSchemaPath + "/type";
                  var $$outStack = $$outStack || [];
                  $$outStack.push(out);
                  out = "";
                  if (it.createErrors !== false) {
                    out += " { keyword: '" + ($errorKeyword || "type") + "' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { type: '";
                    if ($typeIsArray) {
                      out += "" + $typeSchema.join(",");
                    } else {
                      out += "" + $typeSchema;
                    }
                    out += "' } ";
                    if (it.opts.messages !== false) {
                      out += " , message: 'should be ";
                      if ($typeIsArray) {
                        out += "" + $typeSchema.join(",");
                      } else {
                        out += "" + $typeSchema;
                      }
                      out += "' ";
                    }
                    if (it.opts.verbose) {
                      out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
                    }
                    out += " } ";
                  } else {
                    out += " {} ";
                  }
                  var __err = out;
                  out = $$outStack.pop();
                  if (!it.compositeRule && $breakOnError) {
                    if (it.async) {
                      out += " throw new ValidationError([" + __err + "]); ";
                    } else {
                      out += " validate.errors = [" + __err + "]; return false; ";
                    }
                  } else {
                    out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
                  }
                  out += " } ";
                }
              }
              if ($breakOnError) {
                out += " if (errors === ";
                if ($top) {
                  out += "0";
                } else {
                  out += "errs_" + $lvl;
                }
                out += ") { ";
                $closingBraces2 += "}";
              }
            }
          }
        }
      }
      if ($breakOnError) {
        out += " " + $closingBraces2 + " ";
      }
      if ($top) {
        if ($async) {
          out += " if (errors === 0) return data;           ";
          out += " else throw new ValidationError(vErrors); ";
        } else {
          out += " validate.errors = vErrors; ";
          out += " return errors === 0;       ";
        }
        out += " }; return validate;";
      } else {
        out += " var " + $valid + " = errors === errs_" + $lvl + ";";
      }
      function $shouldUseGroup($rulesGroup2) {
        var rules = $rulesGroup2.rules;
        for (var i = 0; i < rules.length; i++)
          if ($shouldUseRule(rules[i])) return true;
      }
      function $shouldUseRule($rule2) {
        return it.schema[$rule2.keyword] !== void 0 || $rule2.implements && $ruleImplementsSomeKeyword($rule2);
      }
      function $ruleImplementsSomeKeyword($rule2) {
        var impl = $rule2.implements;
        for (var i = 0; i < impl.length; i++)
          if (it.schema[impl[i]] !== void 0) return true;
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/compile/index.js
var require_compile = __commonJS({
  "node_modules/ajv/lib/compile/index.js"(exports, module) {
    "use strict";
    var resolve2 = require_resolve();
    var util2 = require_util();
    var errorClasses = require_error_classes();
    var stableStringify = require_fast_json_stable_stringify();
    var validateGenerator = require_validate();
    var ucs2length = util2.ucs2length;
    var equal = require_fast_deep_equal();
    var ValidationError = errorClasses.Validation;
    module.exports = compile;
    function compile(schema, root, localRefs, baseId) {
      var self = this, opts = this._opts, refVal = [void 0], refs = {}, patterns = [], patternsHash = {}, defaults = [], defaultsHash = {}, customRules = [];
      function patternCode(i, patterns2) {
        var regExpCode = opts.regExp ? "regExp" : "new RegExp";
        return "var pattern" + i + " = " + regExpCode + "(" + util2.toQuotedString(patterns2[i]) + ");";
      }
      root = root || { schema, refVal, refs };
      var c = checkCompiling.call(this, schema, root, baseId);
      var compilation = this._compilations[c.index];
      if (c.compiling) return compilation.callValidate = callValidate;
      var formats = this._formats;
      var RULES = this.RULES;
      try {
        var v = localCompile(schema, root, localRefs, baseId);
        compilation.validate = v;
        var cv = compilation.callValidate;
        if (cv) {
          cv.schema = v.schema;
          cv.errors = null;
          cv.refs = v.refs;
          cv.refVal = v.refVal;
          cv.root = v.root;
          cv.$async = v.$async;
          if (opts.sourceCode) cv.source = v.source;
        }
        return v;
      } finally {
        endCompiling.call(this, schema, root, baseId);
      }
      function callValidate() {
        var validate = compilation.validate;
        var result = validate.apply(this, arguments);
        callValidate.errors = validate.errors;
        return result;
      }
      function localCompile(_schema, _root, localRefs2, baseId2) {
        var isRoot = !_root || _root && _root.schema == _schema;
        if (_root.schema != root.schema)
          return compile.call(self, _schema, _root, localRefs2, baseId2);
        var $async = _schema.$async === true;
        var sourceCode = validateGenerator({
          isTop: true,
          schema: _schema,
          isRoot,
          baseId: baseId2,
          root: _root,
          schemaPath: "",
          errSchemaPath: "#",
          errorPath: '""',
          MissingRefError: errorClasses.MissingRef,
          RULES,
          validate: validateGenerator,
          util: util2,
          resolve: resolve2,
          resolveRef,
          usePattern,
          useDefault,
          useCustomRule,
          opts,
          formats,
          logger: self.logger,
          self
        });
        sourceCode = vars(refVal, refValCode) + vars(patterns, patternCode) + vars(defaults, defaultCode) + vars(customRules, customRuleCode) + sourceCode;
        if (opts.processCode) sourceCode = opts.processCode(sourceCode, _schema);
        var validate;
        try {
          var makeValidate = new Function(
            "self",
            "RULES",
            "formats",
            "root",
            "refVal",
            "defaults",
            "customRules",
            "equal",
            "ucs2length",
            "ValidationError",
            "regExp",
            sourceCode
          );
          validate = makeValidate(
            self,
            RULES,
            formats,
            root,
            refVal,
            defaults,
            customRules,
            equal,
            ucs2length,
            ValidationError,
            opts.regExp
          );
          refVal[0] = validate;
        } catch (e2) {
          self.logger.error("Error compiling schema, function code:", sourceCode);
          throw e2;
        }
        validate.schema = _schema;
        validate.errors = null;
        validate.refs = refs;
        validate.refVal = refVal;
        validate.root = isRoot ? validate : _root;
        if ($async) validate.$async = true;
        if (opts.sourceCode === true) {
          validate.source = {
            code: sourceCode,
            patterns,
            defaults
          };
        }
        return validate;
      }
      function resolveRef(baseId2, ref, isRoot) {
        ref = resolve2.url(baseId2, ref);
        var refIndex = refs[ref];
        var _refVal, refCode;
        if (refIndex !== void 0) {
          _refVal = refVal[refIndex];
          refCode = "refVal[" + refIndex + "]";
          return resolvedRef(_refVal, refCode);
        }
        if (!isRoot && root.refs) {
          var rootRefId = root.refs[ref];
          if (rootRefId !== void 0) {
            _refVal = root.refVal[rootRefId];
            refCode = addLocalRef(ref, _refVal);
            return resolvedRef(_refVal, refCode);
          }
        }
        refCode = addLocalRef(ref);
        var v2 = resolve2.call(self, localCompile, root, ref);
        if (v2 === void 0) {
          var localSchema = localRefs && localRefs[ref];
          if (localSchema) {
            v2 = resolve2.inlineRef(localSchema, opts.inlineRefs) ? localSchema : compile.call(self, localSchema, root, localRefs, baseId2);
          }
        }
        if (v2 === void 0) {
          removeLocalRef(ref);
        } else {
          replaceLocalRef(ref, v2);
          return resolvedRef(v2, refCode);
        }
      }
      function addLocalRef(ref, v2) {
        var refId = refVal.length;
        refVal[refId] = v2;
        refs[ref] = refId;
        return "refVal" + refId;
      }
      function removeLocalRef(ref) {
        delete refs[ref];
      }
      function replaceLocalRef(ref, v2) {
        var refId = refs[ref];
        refVal[refId] = v2;
      }
      function resolvedRef(refVal2, code) {
        return typeof refVal2 == "object" || typeof refVal2 == "boolean" ? { code, schema: refVal2, inline: true } : { code, $async: refVal2 && !!refVal2.$async };
      }
      function usePattern(regexStr) {
        var index = patternsHash[regexStr];
        if (index === void 0) {
          index = patternsHash[regexStr] = patterns.length;
          patterns[index] = regexStr;
        }
        return "pattern" + index;
      }
      function useDefault(value) {
        switch (typeof value) {
          case "boolean":
          case "number":
            return "" + value;
          case "string":
            return util2.toQuotedString(value);
          case "object":
            if (value === null) return "null";
            var valueStr = stableStringify(value);
            var index = defaultsHash[valueStr];
            if (index === void 0) {
              index = defaultsHash[valueStr] = defaults.length;
              defaults[index] = value;
            }
            return "default" + index;
        }
      }
      function useCustomRule(rule, schema2, parentSchema, it) {
        if (self._opts.validateSchema !== false) {
          var deps = rule.definition.dependencies;
          if (deps && !deps.every(function(keyword) {
            return Object.prototype.hasOwnProperty.call(parentSchema, keyword);
          }))
            throw new Error("parent schema must have all required keywords: " + deps.join(","));
          var validateSchema = rule.definition.validateSchema;
          if (validateSchema) {
            var valid = validateSchema(schema2);
            if (!valid) {
              var message = "keyword schema is invalid: " + self.errorsText(validateSchema.errors);
              if (self._opts.validateSchema == "log") self.logger.error(message);
              else throw new Error(message);
            }
          }
        }
        var compile2 = rule.definition.compile, inline = rule.definition.inline, macro = rule.definition.macro;
        var validate;
        if (compile2) {
          validate = compile2.call(self, schema2, parentSchema, it);
        } else if (macro) {
          validate = macro.call(self, schema2, parentSchema, it);
          if (opts.validateSchema !== false) self.validateSchema(validate, true);
        } else if (inline) {
          validate = inline.call(self, it, rule.keyword, schema2, parentSchema);
        } else {
          validate = rule.definition.validate;
          if (!validate) return;
        }
        if (validate === void 0)
          throw new Error('custom keyword "' + rule.keyword + '"failed to compile');
        var index = customRules.length;
        customRules[index] = validate;
        return {
          code: "customRule" + index,
          validate
        };
      }
    }
    function checkCompiling(schema, root, baseId) {
      var index = compIndex.call(this, schema, root, baseId);
      if (index >= 0) return { index, compiling: true };
      index = this._compilations.length;
      this._compilations[index] = {
        schema,
        root,
        baseId
      };
      return { index, compiling: false };
    }
    function endCompiling(schema, root, baseId) {
      var i = compIndex.call(this, schema, root, baseId);
      if (i >= 0) this._compilations.splice(i, 1);
    }
    function compIndex(schema, root, baseId) {
      for (var i = 0; i < this._compilations.length; i++) {
        var c = this._compilations[i];
        if (c.schema == schema && c.root == root && c.baseId == baseId) return i;
      }
      return -1;
    }
    function defaultCode(i) {
      return "var default" + i + " = defaults[" + i + "];";
    }
    function refValCode(i, refVal) {
      return refVal[i] === void 0 ? "" : "var refVal" + i + " = refVal[" + i + "];";
    }
    function customRuleCode(i) {
      return "var customRule" + i + " = customRules[" + i + "];";
    }
    function vars(arr, statement) {
      if (!arr.length) return "";
      var code = "";
      for (var i = 0; i < arr.length; i++)
        code += statement(i, arr);
      return code;
    }
  }
});

// node_modules/ajv/lib/cache.js
var require_cache = __commonJS({
  "node_modules/ajv/lib/cache.js"(exports, module) {
    "use strict";
    var Cache = module.exports = function Cache2() {
      this._cache = {};
    };
    Cache.prototype.put = function Cache_put(key, value) {
      this._cache[key] = value;
    };
    Cache.prototype.get = function Cache_get(key) {
      return this._cache[key];
    };
    Cache.prototype.del = function Cache_del(key) {
      delete this._cache[key];
    };
    Cache.prototype.clear = function Cache_clear() {
      this._cache = {};
    };
  }
});

// node_modules/ajv/lib/compile/formats.js
var require_formats = __commonJS({
  "node_modules/ajv/lib/compile/formats.js"(exports, module) {
    "use strict";
    var util2 = require_util();
    var DATE = /^(\d\d\d\d)-(\d\d)-(\d\d)$/;
    var DAYS = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    var TIME = /^(\d\d):(\d\d):(\d\d)(\.\d+)?(z|[+-]\d\d(?::?\d\d)?)?$/i;
    var HOSTNAME = /^(?=.{1,253}\.?$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[-0-9a-z]{0,61}[0-9a-z])?)*\.?$/i;
    var URI = /^(?:[a-z][a-z0-9+\-.]*:)(?:\/?\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:(?:[0-9a-f]{1,4}:){6}|::(?:[0-9a-f]{1,4}:){5}|(?:[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){4}|(?:(?:[0-9a-f]{1,4}:){0,1}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){3}|(?:(?:[0-9a-f]{1,4}:){0,2}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){2}|(?:(?:[0-9a-f]{1,4}:){0,3}[0-9a-f]{1,4})?::[0-9a-f]{1,4}:|(?:(?:[0-9a-f]{1,4}:){0,4}[0-9a-f]{1,4})?::)(?:[0-9a-f]{1,4}:[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?))|(?:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})?::[0-9a-f]{1,4}|(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::)|[Vv][0-9a-f]+\.[a-z0-9\-._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|(?:[a-z0-9\-._~!$&'()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)(?:\?(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i;
    var URIREF = /^(?:[a-z][a-z0-9+\-.]*:)?(?:\/?\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:(?:[0-9a-f]{1,4}:){6}|::(?:[0-9a-f]{1,4}:){5}|(?:[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){4}|(?:(?:[0-9a-f]{1,4}:){0,1}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){3}|(?:(?:[0-9a-f]{1,4}:){0,2}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){2}|(?:(?:[0-9a-f]{1,4}:){0,3}[0-9a-f]{1,4})?::[0-9a-f]{1,4}:|(?:(?:[0-9a-f]{1,4}:){0,4}[0-9a-f]{1,4})?::)(?:[0-9a-f]{1,4}:[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?))|(?:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})?::[0-9a-f]{1,4}|(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::)|[Vv][0-9a-f]+\.[a-z0-9\-._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|(?:[a-z0-9\-._~!$&'"()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*)?(?:\?(?:[a-z0-9\-._~!$&'"()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[a-z0-9\-._~!$&'"()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i;
    var URITEMPLATE = /^(?:(?:[^\x00-\x20"'<>%\\^`{|}]|%[0-9a-f]{2})|\{[+#./;?&=,!@|]?(?:[a-z0-9_]|%[0-9a-f]{2})+(?::[1-9][0-9]{0,3}|\*)?(?:,(?:[a-z0-9_]|%[0-9a-f]{2})+(?::[1-9][0-9]{0,3}|\*)?)*\})*$/i;
    var URL2 = /^(?:(?:http[s\u017F]?|ftp):\/\/)(?:(?:[\0-\x08\x0E-\x1F!-\x9F\xA1-\u167F\u1681-\u1FFF\u200B-\u2027\u202A-\u202E\u2030-\u205E\u2060-\u2FFF\u3001-\uD7FF\uE000-\uFEFE\uFF00-\uFFFF]|[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF])+(?::(?:[\0-\x08\x0E-\x1F!-\x9F\xA1-\u167F\u1681-\u1FFF\u200B-\u2027\u202A-\u202E\u2030-\u205E\u2060-\u2FFF\u3001-\uD7FF\uE000-\uFEFE\uFF00-\uFFFF]|[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF])*)?@)?(?:(?!10(?:\.[0-9]{1,3}){3})(?!127(?:\.[0-9]{1,3}){3})(?!169\.254(?:\.[0-9]{1,3}){2})(?!192\.168(?:\.[0-9]{1,3}){2})(?!172\.(?:1[6-9]|2[0-9]|3[01])(?:\.[0-9]{1,3}){2})(?:[1-9][0-9]?|1[0-9][0-9]|2[01][0-9]|22[0-3])(?:\.(?:1?[0-9]{1,2}|2[0-4][0-9]|25[0-5])){2}(?:\.(?:[1-9][0-9]?|1[0-9][0-9]|2[0-4][0-9]|25[0-4]))|(?:(?:(?:[0-9a-z\xA1-\uD7FF\uE000-\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF])+-)*(?:[0-9a-z\xA1-\uD7FF\uE000-\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF])+)(?:\.(?:(?:[0-9a-z\xA1-\uD7FF\uE000-\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF])+-)*(?:[0-9a-z\xA1-\uD7FF\uE000-\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF])+)*(?:\.(?:(?:[a-z\xA1-\uD7FF\uE000-\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]){2,})))(?::[0-9]{2,5})?(?:\/(?:[\0-\x08\x0E-\x1F!-\x9F\xA1-\u167F\u1681-\u1FFF\u200B-\u2027\u202A-\u202E\u2030-\u205E\u2060-\u2FFF\u3001-\uD7FF\uE000-\uFEFE\uFF00-\uFFFF]|[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF])*)?$/i;
    var UUID = /^(?:urn:uuid:)?[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
    var JSON_POINTER = /^(?:\/(?:[^~/]|~0|~1)*)*$/;
    var JSON_POINTER_URI_FRAGMENT = /^#(?:\/(?:[a-z0-9_\-.!$&'()*+,;:=@]|%[0-9a-f]{2}|~0|~1)*)*$/i;
    var RELATIVE_JSON_POINTER = /^(?:0|[1-9][0-9]*)(?:#|(?:\/(?:[^~/]|~0|~1)*)*)$/;
    module.exports = formats;
    function formats(mode) {
      mode = mode == "full" ? "full" : "fast";
      return util2.copy(formats[mode], /* @__PURE__ */ Object.create(null));
    }
    formats.fast = {
      // date: http://tools.ietf.org/html/rfc3339#section-5.6
      date: /^\d\d\d\d-[0-1]\d-[0-3]\d$/,
      // date-time: http://tools.ietf.org/html/rfc3339#section-5.6
      time: /^(?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)?$/i,
      "date-time": /^\d\d\d\d-[0-1]\d-[0-3]\d[t\s](?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)$/i,
      // uri: https://github.com/mafintosh/is-my-json-valid/blob/master/formats.js
      uri: /^(?:[a-z][a-z0-9+\-.]*:)(?:\/?\/)?[^\s]*$/i,
      "uri-reference": /^(?:(?:[a-z][a-z0-9+\-.]*:)?\/?\/)?(?:[^\\\s#][^\s#]*)?(?:#[^\\\s]*)?$/i,
      "uri-template": URITEMPLATE,
      url: URL2,
      // email (sources from jsen validator):
      // http://stackoverflow.com/questions/201323/using-a-regular-expression-to-validate-an-email-address#answer-8829363
      // http://www.w3.org/TR/html5/forms.html#valid-e-mail-address (search for 'willful violation')
      email: /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i,
      hostname: HOSTNAME,
      // optimized https://www.safaribooksonline.com/library/view/regular-expressions-cookbook/9780596802837/ch07s16.html
      ipv4: /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)$/,
      // optimized http://stackoverflow.com/questions/53497/regular-expression-that-matches-valid-ipv6-addresses
      ipv6: /^\s*(?:(?:(?:[0-9a-f]{1,4}:){7}(?:[0-9a-f]{1,4}|:))|(?:(?:[0-9a-f]{1,4}:){6}(?::[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(?:(?:[0-9a-f]{1,4}:){5}(?:(?:(?::[0-9a-f]{1,4}){1,2})|:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(?:(?:[0-9a-f]{1,4}:){4}(?:(?:(?::[0-9a-f]{1,4}){1,3})|(?:(?::[0-9a-f]{1,4})?:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?:(?:[0-9a-f]{1,4}:){3}(?:(?:(?::[0-9a-f]{1,4}){1,4})|(?:(?::[0-9a-f]{1,4}){0,2}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?:(?:[0-9a-f]{1,4}:){2}(?:(?:(?::[0-9a-f]{1,4}){1,5})|(?:(?::[0-9a-f]{1,4}){0,3}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?:(?:[0-9a-f]{1,4}:){1}(?:(?:(?::[0-9a-f]{1,4}){1,6})|(?:(?::[0-9a-f]{1,4}){0,4}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?::(?:(?:(?::[0-9a-f]{1,4}){1,7})|(?:(?::[0-9a-f]{1,4}){0,5}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:)))(?:%.+)?\s*$/i,
      regex,
      // uuid: http://tools.ietf.org/html/rfc4122
      uuid: UUID,
      // JSON-pointer: https://tools.ietf.org/html/rfc6901
      // uri fragment: https://tools.ietf.org/html/rfc3986#appendix-A
      "json-pointer": JSON_POINTER,
      "json-pointer-uri-fragment": JSON_POINTER_URI_FRAGMENT,
      // relative JSON-pointer: http://tools.ietf.org/html/draft-luff-relative-json-pointer-00
      "relative-json-pointer": RELATIVE_JSON_POINTER
    };
    formats.full = {
      date,
      time,
      "date-time": date_time,
      uri,
      "uri-reference": URIREF,
      "uri-template": URITEMPLATE,
      url: URL2,
      email: /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i,
      hostname: HOSTNAME,
      ipv4: /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)$/,
      ipv6: /^\s*(?:(?:(?:[0-9a-f]{1,4}:){7}(?:[0-9a-f]{1,4}|:))|(?:(?:[0-9a-f]{1,4}:){6}(?::[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(?:(?:[0-9a-f]{1,4}:){5}(?:(?:(?::[0-9a-f]{1,4}){1,2})|:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(?:(?:[0-9a-f]{1,4}:){4}(?:(?:(?::[0-9a-f]{1,4}){1,3})|(?:(?::[0-9a-f]{1,4})?:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?:(?:[0-9a-f]{1,4}:){3}(?:(?:(?::[0-9a-f]{1,4}){1,4})|(?:(?::[0-9a-f]{1,4}){0,2}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?:(?:[0-9a-f]{1,4}:){2}(?:(?:(?::[0-9a-f]{1,4}){1,5})|(?:(?::[0-9a-f]{1,4}){0,3}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?:(?:[0-9a-f]{1,4}:){1}(?:(?:(?::[0-9a-f]{1,4}){1,6})|(?:(?::[0-9a-f]{1,4}){0,4}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(?::(?:(?:(?::[0-9a-f]{1,4}){1,7})|(?:(?::[0-9a-f]{1,4}){0,5}:(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:)))(?:%.+)?\s*$/i,
      regex,
      uuid: UUID,
      "json-pointer": JSON_POINTER,
      "json-pointer-uri-fragment": JSON_POINTER_URI_FRAGMENT,
      "relative-json-pointer": RELATIVE_JSON_POINTER
    };
    function isLeapYear(year) {
      return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    }
    function date(str) {
      var matches = str.match(DATE);
      if (!matches) return false;
      var year = +matches[1];
      var month = +matches[2];
      var day = +matches[3];
      return month >= 1 && month <= 12 && day >= 1 && day <= (month == 2 && isLeapYear(year) ? 29 : DAYS[month]);
    }
    function time(str, full) {
      var matches = str.match(TIME);
      if (!matches) return false;
      var hour = matches[1];
      var minute = matches[2];
      var second = matches[3];
      var timeZone = matches[5];
      return (hour <= 23 && minute <= 59 && second <= 59 || hour == 23 && minute == 59 && second == 60) && (!full || timeZone);
    }
    var DATE_TIME_SEPARATOR = /t|\s/i;
    function date_time(str) {
      var dateTime = str.split(DATE_TIME_SEPARATOR);
      return dateTime.length == 2 && date(dateTime[0]) && time(dateTime[1], true);
    }
    var NOT_URI_FRAGMENT = /\/|:/;
    function uri(str) {
      return NOT_URI_FRAGMENT.test(str) && URI.test(str);
    }
    var Z_ANCHOR = /[^\\]\\Z/;
    function regex(str) {
      if (Z_ANCHOR.test(str)) return false;
      try {
        new RegExp(str);
        return true;
      } catch (e2) {
        return false;
      }
    }
  }
});

// node_modules/ajv/lib/dotjs/ref.js
var require_ref = __commonJS({
  "node_modules/ajv/lib/dotjs/ref.js"(exports, module) {
    "use strict";
    module.exports = function generate_ref(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $async, $refCode;
      if ($schema == "#" || $schema == "#/") {
        if (it.isRoot) {
          $async = it.async;
          $refCode = "validate";
        } else {
          $async = it.root.schema.$async === true;
          $refCode = "root.refVal[0]";
        }
      } else {
        var $refVal = it.resolveRef(it.baseId, $schema, it.isRoot);
        if ($refVal === void 0) {
          var $message = it.MissingRefError.message(it.baseId, $schema);
          if (it.opts.missingRefs == "fail") {
            it.logger.error($message);
            var $$outStack = $$outStack || [];
            $$outStack.push(out);
            out = "";
            if (it.createErrors !== false) {
              out += " { keyword: '$ref' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { ref: '" + it.util.escapeQuotes($schema) + "' } ";
              if (it.opts.messages !== false) {
                out += " , message: 'can\\'t resolve reference " + it.util.escapeQuotes($schema) + "' ";
              }
              if (it.opts.verbose) {
                out += " , schema: " + it.util.toQuotedString($schema) + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
              }
              out += " } ";
            } else {
              out += " {} ";
            }
            var __err = out;
            out = $$outStack.pop();
            if (!it.compositeRule && $breakOnError) {
              if (it.async) {
                out += " throw new ValidationError([" + __err + "]); ";
              } else {
                out += " validate.errors = [" + __err + "]; return false; ";
              }
            } else {
              out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
            }
            if ($breakOnError) {
              out += " if (false) { ";
            }
          } else if (it.opts.missingRefs == "ignore") {
            it.logger.warn($message);
            if ($breakOnError) {
              out += " if (true) { ";
            }
          } else {
            throw new it.MissingRefError(it.baseId, $schema, $message);
          }
        } else if ($refVal.inline) {
          var $it = it.util.copy(it);
          $it.level++;
          var $nextValid = "valid" + $it.level;
          $it.schema = $refVal.schema;
          $it.schemaPath = "";
          $it.errSchemaPath = $schema;
          var $code = it.validate($it).replace(/validate\.schema/g, $refVal.code);
          out += " " + $code + " ";
          if ($breakOnError) {
            out += " if (" + $nextValid + ") { ";
          }
        } else {
          $async = $refVal.$async === true || it.async && $refVal.$async !== false;
          $refCode = $refVal.code;
        }
      }
      if ($refCode) {
        var $$outStack = $$outStack || [];
        $$outStack.push(out);
        out = "";
        if (it.opts.passContext) {
          out += " " + $refCode + ".call(this, ";
        } else {
          out += " " + $refCode + "( ";
        }
        out += " " + $data + ", (dataPath || '')";
        if (it.errorPath != '""') {
          out += " + " + it.errorPath;
        }
        var $parentData = $dataLvl ? "data" + ($dataLvl - 1 || "") : "parentData", $parentDataProperty = $dataLvl ? it.dataPathArr[$dataLvl] : "parentDataProperty";
        out += " , " + $parentData + " , " + $parentDataProperty + ", rootData)  ";
        var __callValidate = out;
        out = $$outStack.pop();
        if ($async) {
          if (!it.async) throw new Error("async schema referenced by sync schema");
          if ($breakOnError) {
            out += " var " + $valid + "; ";
          }
          out += " try { await " + __callValidate + "; ";
          if ($breakOnError) {
            out += " " + $valid + " = true; ";
          }
          out += " } catch (e) { if (!(e instanceof ValidationError)) throw e; if (vErrors === null) vErrors = e.errors; else vErrors = vErrors.concat(e.errors); errors = vErrors.length; ";
          if ($breakOnError) {
            out += " " + $valid + " = false; ";
          }
          out += " } ";
          if ($breakOnError) {
            out += " if (" + $valid + ") { ";
          }
        } else {
          out += " if (!" + __callValidate + ") { if (vErrors === null) vErrors = " + $refCode + ".errors; else vErrors = vErrors.concat(" + $refCode + ".errors); errors = vErrors.length; } ";
          if ($breakOnError) {
            out += " else { ";
          }
        }
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/allOf.js
var require_allOf = __commonJS({
  "node_modules/ajv/lib/dotjs/allOf.js"(exports, module) {
    "use strict";
    module.exports = function generate_allOf(it, $keyword, $ruleType) {
      var out = " ";
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $it = it.util.copy(it);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $currentBaseId = $it.baseId, $allSchemasEmpty = true;
      var arr1 = $schema;
      if (arr1) {
        var $sch, $i = -1, l1 = arr1.length - 1;
        while ($i < l1) {
          $sch = arr1[$i += 1];
          if (it.opts.strictKeywords ? typeof $sch == "object" && Object.keys($sch).length > 0 || $sch === false : it.util.schemaHasRules($sch, it.RULES.all)) {
            $allSchemasEmpty = false;
            $it.schema = $sch;
            $it.schemaPath = $schemaPath + "[" + $i + "]";
            $it.errSchemaPath = $errSchemaPath + "/" + $i;
            out += "  " + it.validate($it) + " ";
            $it.baseId = $currentBaseId;
            if ($breakOnError) {
              out += " if (" + $nextValid + ") { ";
              $closingBraces += "}";
            }
          }
        }
      }
      if ($breakOnError) {
        if ($allSchemasEmpty) {
          out += " if (true) { ";
        } else {
          out += " " + $closingBraces.slice(0, -1) + " ";
        }
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/anyOf.js
var require_anyOf = __commonJS({
  "node_modules/ajv/lib/dotjs/anyOf.js"(exports, module) {
    "use strict";
    module.exports = function generate_anyOf(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $errs = "errs__" + $lvl;
      var $it = it.util.copy(it);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $noEmptySchema = $schema.every(function($sch2) {
        return it.opts.strictKeywords ? typeof $sch2 == "object" && Object.keys($sch2).length > 0 || $sch2 === false : it.util.schemaHasRules($sch2, it.RULES.all);
      });
      if ($noEmptySchema) {
        var $currentBaseId = $it.baseId;
        out += " var " + $errs + " = errors; var " + $valid + " = false;  ";
        var $wasComposite = it.compositeRule;
        it.compositeRule = $it.compositeRule = true;
        var arr1 = $schema;
        if (arr1) {
          var $sch, $i = -1, l1 = arr1.length - 1;
          while ($i < l1) {
            $sch = arr1[$i += 1];
            $it.schema = $sch;
            $it.schemaPath = $schemaPath + "[" + $i + "]";
            $it.errSchemaPath = $errSchemaPath + "/" + $i;
            out += "  " + it.validate($it) + " ";
            $it.baseId = $currentBaseId;
            out += " " + $valid + " = " + $valid + " || " + $nextValid + "; if (!" + $valid + ") { ";
            $closingBraces += "}";
          }
        }
        it.compositeRule = $it.compositeRule = $wasComposite;
        out += " " + $closingBraces + " if (!" + $valid + ") {   var err =   ";
        if (it.createErrors !== false) {
          out += " { keyword: 'anyOf' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: {} ";
          if (it.opts.messages !== false) {
            out += " , message: 'should match some schema in anyOf' ";
          }
          if (it.opts.verbose) {
            out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        if (!it.compositeRule && $breakOnError) {
          if (it.async) {
            out += " throw new ValidationError(vErrors); ";
          } else {
            out += " validate.errors = vErrors; return false; ";
          }
        }
        out += " } else {  errors = " + $errs + "; if (vErrors !== null) { if (" + $errs + ") vErrors.length = " + $errs + "; else vErrors = null; } ";
        if (it.opts.allErrors) {
          out += " } ";
        }
      } else {
        if ($breakOnError) {
          out += " if (true) { ";
        }
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/comment.js
var require_comment = __commonJS({
  "node_modules/ajv/lib/dotjs/comment.js"(exports, module) {
    "use strict";
    module.exports = function generate_comment(it, $keyword, $ruleType) {
      var out = " ";
      var $schema = it.schema[$keyword];
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $comment = it.util.toQuotedString($schema);
      if (it.opts.$comment === true) {
        out += " console.log(" + $comment + ");";
      } else if (typeof it.opts.$comment == "function") {
        out += " self._opts.$comment(" + $comment + ", " + it.util.toQuotedString($errSchemaPath) + ", validate.root.schema);";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/const.js
var require_const = __commonJS({
  "node_modules/ajv/lib/dotjs/const.js"(exports, module) {
    "use strict";
    module.exports = function generate_const(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $isData = it.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it.util.getData($schema.$data, $dataLvl, it.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      if (!$isData) {
        out += " var schema" + $lvl + " = validate.schema" + $schemaPath + ";";
      }
      out += "var " + $valid + " = equal(" + $data + ", schema" + $lvl + "); if (!" + $valid + ") {   ";
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it.createErrors !== false) {
        out += " { keyword: 'const' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { allowedValue: schema" + $lvl + " } ";
        if (it.opts.messages !== false) {
          out += " , message: 'should be equal to constant' ";
        }
        if (it.opts.verbose) {
          out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it.compositeRule && $breakOnError) {
        if (it.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += " }";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/contains.js
var require_contains = __commonJS({
  "node_modules/ajv/lib/dotjs/contains.js"(exports, module) {
    "use strict";
    module.exports = function generate_contains(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $errs = "errs__" + $lvl;
      var $it = it.util.copy(it);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $idx = "i" + $lvl, $dataNxt = $it.dataLevel = it.dataLevel + 1, $nextData = "data" + $dataNxt, $currentBaseId = it.baseId, $nonEmptySchema = it.opts.strictKeywords ? typeof $schema == "object" && Object.keys($schema).length > 0 || $schema === false : it.util.schemaHasRules($schema, it.RULES.all);
      out += "var " + $errs + " = errors;var " + $valid + ";";
      if ($nonEmptySchema) {
        var $wasComposite = it.compositeRule;
        it.compositeRule = $it.compositeRule = true;
        $it.schema = $schema;
        $it.schemaPath = $schemaPath;
        $it.errSchemaPath = $errSchemaPath;
        out += " var " + $nextValid + " = false; for (var " + $idx + " = 0; " + $idx + " < " + $data + ".length; " + $idx + "++) { ";
        $it.errorPath = it.util.getPathExpr(it.errorPath, $idx, it.opts.jsonPointers, true);
        var $passData = $data + "[" + $idx + "]";
        $it.dataPathArr[$dataNxt] = $idx;
        var $code = it.validate($it);
        $it.baseId = $currentBaseId;
        if (it.util.varOccurences($code, $nextData) < 2) {
          out += " " + it.util.varReplace($code, $nextData, $passData) + " ";
        } else {
          out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
        }
        out += " if (" + $nextValid + ") break; }  ";
        it.compositeRule = $it.compositeRule = $wasComposite;
        out += " " + $closingBraces + " if (!" + $nextValid + ") {";
      } else {
        out += " if (" + $data + ".length == 0) {";
      }
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it.createErrors !== false) {
        out += " { keyword: 'contains' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: {} ";
        if (it.opts.messages !== false) {
          out += " , message: 'should contain a valid item' ";
        }
        if (it.opts.verbose) {
          out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it.compositeRule && $breakOnError) {
        if (it.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += " } else { ";
      if ($nonEmptySchema) {
        out += "  errors = " + $errs + "; if (vErrors !== null) { if (" + $errs + ") vErrors.length = " + $errs + "; else vErrors = null; } ";
      }
      if (it.opts.allErrors) {
        out += " } ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/dependencies.js
var require_dependencies = __commonJS({
  "node_modules/ajv/lib/dotjs/dependencies.js"(exports, module) {
    "use strict";
    module.exports = function generate_dependencies(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $errs = "errs__" + $lvl;
      var $it = it.util.copy(it);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $schemaDeps = {}, $propertyDeps = {}, $ownProperties = it.opts.ownProperties;
      for ($property in $schema) {
        if ($property == "__proto__") continue;
        var $sch = $schema[$property];
        var $deps = Array.isArray($sch) ? $propertyDeps : $schemaDeps;
        $deps[$property] = $sch;
      }
      out += "var " + $errs + " = errors;";
      var $currentErrorPath = it.errorPath;
      out += "var missing" + $lvl + ";";
      for (var $property in $propertyDeps) {
        $deps = $propertyDeps[$property];
        if ($deps.length) {
          out += " if ( " + $data + it.util.getProperty($property) + " !== undefined ";
          if ($ownProperties) {
            out += " && Object.prototype.hasOwnProperty.call(" + $data + ", '" + it.util.escapeQuotes($property) + "') ";
          }
          if ($breakOnError) {
            out += " && ( ";
            var arr1 = $deps;
            if (arr1) {
              var $propertyKey, $i = -1, l1 = arr1.length - 1;
              while ($i < l1) {
                $propertyKey = arr1[$i += 1];
                if ($i) {
                  out += " || ";
                }
                var $prop = it.util.getProperty($propertyKey), $useData = $data + $prop;
                out += " ( ( " + $useData + " === undefined ";
                if ($ownProperties) {
                  out += " || ! Object.prototype.hasOwnProperty.call(" + $data + ", '" + it.util.escapeQuotes($propertyKey) + "') ";
                }
                out += ") && (missing" + $lvl + " = " + it.util.toQuotedString(it.opts.jsonPointers ? $propertyKey : $prop) + ") ) ";
              }
            }
            out += ")) {  ";
            var $propertyPath = "missing" + $lvl, $missingProperty = "' + " + $propertyPath + " + '";
            if (it.opts._errorDataPathProperty) {
              it.errorPath = it.opts.jsonPointers ? it.util.getPathExpr($currentErrorPath, $propertyPath, true) : $currentErrorPath + " + " + $propertyPath;
            }
            var $$outStack = $$outStack || [];
            $$outStack.push(out);
            out = "";
            if (it.createErrors !== false) {
              out += " { keyword: 'dependencies' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { property: '" + it.util.escapeQuotes($property) + "', missingProperty: '" + $missingProperty + "', depsCount: " + $deps.length + ", deps: '" + it.util.escapeQuotes($deps.length == 1 ? $deps[0] : $deps.join(", ")) + "' } ";
              if (it.opts.messages !== false) {
                out += " , message: 'should have ";
                if ($deps.length == 1) {
                  out += "property " + it.util.escapeQuotes($deps[0]);
                } else {
                  out += "properties " + it.util.escapeQuotes($deps.join(", "));
                }
                out += " when property " + it.util.escapeQuotes($property) + " is present' ";
              }
              if (it.opts.verbose) {
                out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
              }
              out += " } ";
            } else {
              out += " {} ";
            }
            var __err = out;
            out = $$outStack.pop();
            if (!it.compositeRule && $breakOnError) {
              if (it.async) {
                out += " throw new ValidationError([" + __err + "]); ";
              } else {
                out += " validate.errors = [" + __err + "]; return false; ";
              }
            } else {
              out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
            }
          } else {
            out += " ) { ";
            var arr2 = $deps;
            if (arr2) {
              var $propertyKey, i2 = -1, l2 = arr2.length - 1;
              while (i2 < l2) {
                $propertyKey = arr2[i2 += 1];
                var $prop = it.util.getProperty($propertyKey), $missingProperty = it.util.escapeQuotes($propertyKey), $useData = $data + $prop;
                if (it.opts._errorDataPathProperty) {
                  it.errorPath = it.util.getPath($currentErrorPath, $propertyKey, it.opts.jsonPointers);
                }
                out += " if ( " + $useData + " === undefined ";
                if ($ownProperties) {
                  out += " || ! Object.prototype.hasOwnProperty.call(" + $data + ", '" + it.util.escapeQuotes($propertyKey) + "') ";
                }
                out += ") {  var err =   ";
                if (it.createErrors !== false) {
                  out += " { keyword: 'dependencies' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { property: '" + it.util.escapeQuotes($property) + "', missingProperty: '" + $missingProperty + "', depsCount: " + $deps.length + ", deps: '" + it.util.escapeQuotes($deps.length == 1 ? $deps[0] : $deps.join(", ")) + "' } ";
                  if (it.opts.messages !== false) {
                    out += " , message: 'should have ";
                    if ($deps.length == 1) {
                      out += "property " + it.util.escapeQuotes($deps[0]);
                    } else {
                      out += "properties " + it.util.escapeQuotes($deps.join(", "));
                    }
                    out += " when property " + it.util.escapeQuotes($property) + " is present' ";
                  }
                  if (it.opts.verbose) {
                    out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
                  }
                  out += " } ";
                } else {
                  out += " {} ";
                }
                out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; } ";
              }
            }
          }
          out += " }   ";
          if ($breakOnError) {
            $closingBraces += "}";
            out += " else { ";
          }
        }
      }
      it.errorPath = $currentErrorPath;
      var $currentBaseId = $it.baseId;
      for (var $property in $schemaDeps) {
        var $sch = $schemaDeps[$property];
        if (it.opts.strictKeywords ? typeof $sch == "object" && Object.keys($sch).length > 0 || $sch === false : it.util.schemaHasRules($sch, it.RULES.all)) {
          out += " " + $nextValid + " = true; if ( " + $data + it.util.getProperty($property) + " !== undefined ";
          if ($ownProperties) {
            out += " && Object.prototype.hasOwnProperty.call(" + $data + ", '" + it.util.escapeQuotes($property) + "') ";
          }
          out += ") { ";
          $it.schema = $sch;
          $it.schemaPath = $schemaPath + it.util.getProperty($property);
          $it.errSchemaPath = $errSchemaPath + "/" + it.util.escapeFragment($property);
          out += "  " + it.validate($it) + " ";
          $it.baseId = $currentBaseId;
          out += " }  ";
          if ($breakOnError) {
            out += " if (" + $nextValid + ") { ";
            $closingBraces += "}";
          }
        }
      }
      if ($breakOnError) {
        out += "   " + $closingBraces + " if (" + $errs + " == errors) {";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/enum.js
var require_enum = __commonJS({
  "node_modules/ajv/lib/dotjs/enum.js"(exports, module) {
    "use strict";
    module.exports = function generate_enum(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $isData = it.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it.util.getData($schema.$data, $dataLvl, it.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      var $i = "i" + $lvl, $vSchema = "schema" + $lvl;
      if (!$isData) {
        out += " var " + $vSchema + " = validate.schema" + $schemaPath + ";";
      }
      out += "var " + $valid + ";";
      if ($isData) {
        out += " if (schema" + $lvl + " === undefined) " + $valid + " = true; else if (!Array.isArray(schema" + $lvl + ")) " + $valid + " = false; else {";
      }
      out += "" + $valid + " = false;for (var " + $i + "=0; " + $i + "<" + $vSchema + ".length; " + $i + "++) if (equal(" + $data + ", " + $vSchema + "[" + $i + "])) { " + $valid + " = true; break; }";
      if ($isData) {
        out += "  }  ";
      }
      out += " if (!" + $valid + ") {   ";
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it.createErrors !== false) {
        out += " { keyword: 'enum' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { allowedValues: schema" + $lvl + " } ";
        if (it.opts.messages !== false) {
          out += " , message: 'should be equal to one of the allowed values' ";
        }
        if (it.opts.verbose) {
          out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it.compositeRule && $breakOnError) {
        if (it.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += " }";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/format.js
var require_format = __commonJS({
  "node_modules/ajv/lib/dotjs/format.js"(exports, module) {
    "use strict";
    module.exports = function generate_format(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      if (it.opts.format === false) {
        if ($breakOnError) {
          out += " if (true) { ";
        }
        return out;
      }
      var $isData = it.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it.util.getData($schema.$data, $dataLvl, it.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      var $unknownFormats = it.opts.unknownFormats, $allowUnknown = Array.isArray($unknownFormats);
      if ($isData) {
        var $format = "format" + $lvl, $isObject = "isObject" + $lvl, $formatType = "formatType" + $lvl;
        out += " var " + $format + " = formats[" + $schemaValue + "]; var " + $isObject + " = typeof " + $format + " == 'object' && !(" + $format + " instanceof RegExp) && " + $format + ".validate; var " + $formatType + " = " + $isObject + " && " + $format + ".type || 'string'; if (" + $isObject + ") { ";
        if (it.async) {
          out += " var async" + $lvl + " = " + $format + ".async; ";
        }
        out += " " + $format + " = " + $format + ".validate; } if (  ";
        if ($isData) {
          out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'string') || ";
        }
        out += " (";
        if ($unknownFormats != "ignore") {
          out += " (" + $schemaValue + " && !" + $format + " ";
          if ($allowUnknown) {
            out += " && self._opts.unknownFormats.indexOf(" + $schemaValue + ") == -1 ";
          }
          out += ") || ";
        }
        out += " (" + $format + " && " + $formatType + " == '" + $ruleType + "' && !(typeof " + $format + " == 'function' ? ";
        if (it.async) {
          out += " (async" + $lvl + " ? await " + $format + "(" + $data + ") : " + $format + "(" + $data + ")) ";
        } else {
          out += " " + $format + "(" + $data + ") ";
        }
        out += " : " + $format + ".test(" + $data + "))))) {";
      } else {
        var $format = it.formats[$schema];
        if (!$format) {
          if ($unknownFormats == "ignore") {
            it.logger.warn('unknown format "' + $schema + '" ignored in schema at path "' + it.errSchemaPath + '"');
            if ($breakOnError) {
              out += " if (true) { ";
            }
            return out;
          } else if ($allowUnknown && $unknownFormats.indexOf($schema) >= 0) {
            if ($breakOnError) {
              out += " if (true) { ";
            }
            return out;
          } else {
            throw new Error('unknown format "' + $schema + '" is used in schema at path "' + it.errSchemaPath + '"');
          }
        }
        var $isObject = typeof $format == "object" && !($format instanceof RegExp) && $format.validate;
        var $formatType = $isObject && $format.type || "string";
        if ($isObject) {
          var $async = $format.async === true;
          $format = $format.validate;
        }
        if ($formatType != $ruleType) {
          if ($breakOnError) {
            out += " if (true) { ";
          }
          return out;
        }
        if ($async) {
          if (!it.async) throw new Error("async format in sync schema");
          var $formatRef = "formats" + it.util.getProperty($schema) + ".validate";
          out += " if (!(await " + $formatRef + "(" + $data + "))) { ";
        } else {
          out += " if (! ";
          var $formatRef = "formats" + it.util.getProperty($schema);
          if ($isObject) $formatRef += ".validate";
          if (typeof $format == "function") {
            out += " " + $formatRef + "(" + $data + ") ";
          } else {
            out += " " + $formatRef + ".test(" + $data + ") ";
          }
          out += ") { ";
        }
      }
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it.createErrors !== false) {
        out += " { keyword: 'format' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { format:  ";
        if ($isData) {
          out += "" + $schemaValue;
        } else {
          out += "" + it.util.toQuotedString($schema);
        }
        out += "  } ";
        if (it.opts.messages !== false) {
          out += ` , message: 'should match format "`;
          if ($isData) {
            out += "' + " + $schemaValue + " + '";
          } else {
            out += "" + it.util.escapeQuotes($schema);
          }
          out += `"' `;
        }
        if (it.opts.verbose) {
          out += " , schema:  ";
          if ($isData) {
            out += "validate.schema" + $schemaPath;
          } else {
            out += "" + it.util.toQuotedString($schema);
          }
          out += "         , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it.compositeRule && $breakOnError) {
        if (it.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += " } ";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/if.js
var require_if = __commonJS({
  "node_modules/ajv/lib/dotjs/if.js"(exports, module) {
    "use strict";
    module.exports = function generate_if(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $errs = "errs__" + $lvl;
      var $it = it.util.copy(it);
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $thenSch = it.schema["then"], $elseSch = it.schema["else"], $thenPresent = $thenSch !== void 0 && (it.opts.strictKeywords ? typeof $thenSch == "object" && Object.keys($thenSch).length > 0 || $thenSch === false : it.util.schemaHasRules($thenSch, it.RULES.all)), $elsePresent = $elseSch !== void 0 && (it.opts.strictKeywords ? typeof $elseSch == "object" && Object.keys($elseSch).length > 0 || $elseSch === false : it.util.schemaHasRules($elseSch, it.RULES.all)), $currentBaseId = $it.baseId;
      if ($thenPresent || $elsePresent) {
        var $ifClause;
        $it.createErrors = false;
        $it.schema = $schema;
        $it.schemaPath = $schemaPath;
        $it.errSchemaPath = $errSchemaPath;
        out += " var " + $errs + " = errors; var " + $valid + " = true;  ";
        var $wasComposite = it.compositeRule;
        it.compositeRule = $it.compositeRule = true;
        out += "  " + it.validate($it) + " ";
        $it.baseId = $currentBaseId;
        $it.createErrors = true;
        out += "  errors = " + $errs + "; if (vErrors !== null) { if (" + $errs + ") vErrors.length = " + $errs + "; else vErrors = null; }  ";
        it.compositeRule = $it.compositeRule = $wasComposite;
        if ($thenPresent) {
          out += " if (" + $nextValid + ") {  ";
          $it.schema = it.schema["then"];
          $it.schemaPath = it.schemaPath + ".then";
          $it.errSchemaPath = it.errSchemaPath + "/then";
          out += "  " + it.validate($it) + " ";
          $it.baseId = $currentBaseId;
          out += " " + $valid + " = " + $nextValid + "; ";
          if ($thenPresent && $elsePresent) {
            $ifClause = "ifClause" + $lvl;
            out += " var " + $ifClause + " = 'then'; ";
          } else {
            $ifClause = "'then'";
          }
          out += " } ";
          if ($elsePresent) {
            out += " else { ";
          }
        } else {
          out += " if (!" + $nextValid + ") { ";
        }
        if ($elsePresent) {
          $it.schema = it.schema["else"];
          $it.schemaPath = it.schemaPath + ".else";
          $it.errSchemaPath = it.errSchemaPath + "/else";
          out += "  " + it.validate($it) + " ";
          $it.baseId = $currentBaseId;
          out += " " + $valid + " = " + $nextValid + "; ";
          if ($thenPresent && $elsePresent) {
            $ifClause = "ifClause" + $lvl;
            out += " var " + $ifClause + " = 'else'; ";
          } else {
            $ifClause = "'else'";
          }
          out += " } ";
        }
        out += " if (!" + $valid + ") {   var err =   ";
        if (it.createErrors !== false) {
          out += " { keyword: 'if' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { failingKeyword: " + $ifClause + " } ";
          if (it.opts.messages !== false) {
            out += ` , message: 'should match "' + ` + $ifClause + ` + '" schema' `;
          }
          if (it.opts.verbose) {
            out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        if (!it.compositeRule && $breakOnError) {
          if (it.async) {
            out += " throw new ValidationError(vErrors); ";
          } else {
            out += " validate.errors = vErrors; return false; ";
          }
        }
        out += " }   ";
        if ($breakOnError) {
          out += " else { ";
        }
      } else {
        if ($breakOnError) {
          out += " if (true) { ";
        }
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/items.js
var require_items = __commonJS({
  "node_modules/ajv/lib/dotjs/items.js"(exports, module) {
    "use strict";
    module.exports = function generate_items(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $errs = "errs__" + $lvl;
      var $it = it.util.copy(it);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $idx = "i" + $lvl, $dataNxt = $it.dataLevel = it.dataLevel + 1, $nextData = "data" + $dataNxt, $currentBaseId = it.baseId;
      out += "var " + $errs + " = errors;var " + $valid + ";";
      if (Array.isArray($schema)) {
        var $additionalItems = it.schema.additionalItems;
        if ($additionalItems === false) {
          out += " " + $valid + " = " + $data + ".length <= " + $schema.length + "; ";
          var $currErrSchemaPath = $errSchemaPath;
          $errSchemaPath = it.errSchemaPath + "/additionalItems";
          out += "  if (!" + $valid + ") {   ";
          var $$outStack = $$outStack || [];
          $$outStack.push(out);
          out = "";
          if (it.createErrors !== false) {
            out += " { keyword: 'additionalItems' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { limit: " + $schema.length + " } ";
            if (it.opts.messages !== false) {
              out += " , message: 'should NOT have more than " + $schema.length + " items' ";
            }
            if (it.opts.verbose) {
              out += " , schema: false , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
            }
            out += " } ";
          } else {
            out += " {} ";
          }
          var __err = out;
          out = $$outStack.pop();
          if (!it.compositeRule && $breakOnError) {
            if (it.async) {
              out += " throw new ValidationError([" + __err + "]); ";
            } else {
              out += " validate.errors = [" + __err + "]; return false; ";
            }
          } else {
            out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
          }
          out += " } ";
          $errSchemaPath = $currErrSchemaPath;
          if ($breakOnError) {
            $closingBraces += "}";
            out += " else { ";
          }
        }
        var arr1 = $schema;
        if (arr1) {
          var $sch, $i = -1, l1 = arr1.length - 1;
          while ($i < l1) {
            $sch = arr1[$i += 1];
            if (it.opts.strictKeywords ? typeof $sch == "object" && Object.keys($sch).length > 0 || $sch === false : it.util.schemaHasRules($sch, it.RULES.all)) {
              out += " " + $nextValid + " = true; if (" + $data + ".length > " + $i + ") { ";
              var $passData = $data + "[" + $i + "]";
              $it.schema = $sch;
              $it.schemaPath = $schemaPath + "[" + $i + "]";
              $it.errSchemaPath = $errSchemaPath + "/" + $i;
              $it.errorPath = it.util.getPathExpr(it.errorPath, $i, it.opts.jsonPointers, true);
              $it.dataPathArr[$dataNxt] = $i;
              var $code = it.validate($it);
              $it.baseId = $currentBaseId;
              if (it.util.varOccurences($code, $nextData) < 2) {
                out += " " + it.util.varReplace($code, $nextData, $passData) + " ";
              } else {
                out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
              }
              out += " }  ";
              if ($breakOnError) {
                out += " if (" + $nextValid + ") { ";
                $closingBraces += "}";
              }
            }
          }
        }
        if (typeof $additionalItems == "object" && (it.opts.strictKeywords ? typeof $additionalItems == "object" && Object.keys($additionalItems).length > 0 || $additionalItems === false : it.util.schemaHasRules($additionalItems, it.RULES.all))) {
          $it.schema = $additionalItems;
          $it.schemaPath = it.schemaPath + ".additionalItems";
          $it.errSchemaPath = it.errSchemaPath + "/additionalItems";
          out += " " + $nextValid + " = true; if (" + $data + ".length > " + $schema.length + ") {  for (var " + $idx + " = " + $schema.length + "; " + $idx + " < " + $data + ".length; " + $idx + "++) { ";
          $it.errorPath = it.util.getPathExpr(it.errorPath, $idx, it.opts.jsonPointers, true);
          var $passData = $data + "[" + $idx + "]";
          $it.dataPathArr[$dataNxt] = $idx;
          var $code = it.validate($it);
          $it.baseId = $currentBaseId;
          if (it.util.varOccurences($code, $nextData) < 2) {
            out += " " + it.util.varReplace($code, $nextData, $passData) + " ";
          } else {
            out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
          }
          if ($breakOnError) {
            out += " if (!" + $nextValid + ") break; ";
          }
          out += " } }  ";
          if ($breakOnError) {
            out += " if (" + $nextValid + ") { ";
            $closingBraces += "}";
          }
        }
      } else if (it.opts.strictKeywords ? typeof $schema == "object" && Object.keys($schema).length > 0 || $schema === false : it.util.schemaHasRules($schema, it.RULES.all)) {
        $it.schema = $schema;
        $it.schemaPath = $schemaPath;
        $it.errSchemaPath = $errSchemaPath;
        out += "  for (var " + $idx + " = 0; " + $idx + " < " + $data + ".length; " + $idx + "++) { ";
        $it.errorPath = it.util.getPathExpr(it.errorPath, $idx, it.opts.jsonPointers, true);
        var $passData = $data + "[" + $idx + "]";
        $it.dataPathArr[$dataNxt] = $idx;
        var $code = it.validate($it);
        $it.baseId = $currentBaseId;
        if (it.util.varOccurences($code, $nextData) < 2) {
          out += " " + it.util.varReplace($code, $nextData, $passData) + " ";
        } else {
          out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
        }
        if ($breakOnError) {
          out += " if (!" + $nextValid + ") break; ";
        }
        out += " }";
      }
      if ($breakOnError) {
        out += " " + $closingBraces + " if (" + $errs + " == errors) {";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/_limit.js
var require_limit = __commonJS({
  "node_modules/ajv/lib/dotjs/_limit.js"(exports, module) {
    "use strict";
    module.exports = function generate__limit(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $errorKeyword;
      var $data = "data" + ($dataLvl || "");
      var $isData = it.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it.util.getData($schema.$data, $dataLvl, it.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      var $isMax = $keyword == "maximum", $exclusiveKeyword = $isMax ? "exclusiveMaximum" : "exclusiveMinimum", $schemaExcl = it.schema[$exclusiveKeyword], $isDataExcl = it.opts.$data && $schemaExcl && $schemaExcl.$data, $op = $isMax ? "<" : ">", $notOp = $isMax ? ">" : "<", $errorKeyword = void 0;
      if (!($isData || typeof $schema == "number" || $schema === void 0)) {
        throw new Error($keyword + " must be number");
      }
      if (!($isDataExcl || $schemaExcl === void 0 || typeof $schemaExcl == "number" || typeof $schemaExcl == "boolean")) {
        throw new Error($exclusiveKeyword + " must be number or boolean");
      }
      if ($isDataExcl) {
        var $schemaValueExcl = it.util.getData($schemaExcl.$data, $dataLvl, it.dataPathArr), $exclusive = "exclusive" + $lvl, $exclType = "exclType" + $lvl, $exclIsNumber = "exclIsNumber" + $lvl, $opExpr = "op" + $lvl, $opStr = "' + " + $opExpr + " + '";
        out += " var schemaExcl" + $lvl + " = " + $schemaValueExcl + "; ";
        $schemaValueExcl = "schemaExcl" + $lvl;
        out += " var " + $exclusive + "; var " + $exclType + " = typeof " + $schemaValueExcl + "; if (" + $exclType + " != 'boolean' && " + $exclType + " != 'undefined' && " + $exclType + " != 'number') { ";
        var $errorKeyword = $exclusiveKeyword;
        var $$outStack = $$outStack || [];
        $$outStack.push(out);
        out = "";
        if (it.createErrors !== false) {
          out += " { keyword: '" + ($errorKeyword || "_exclusiveLimit") + "' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: {} ";
          if (it.opts.messages !== false) {
            out += " , message: '" + $exclusiveKeyword + " should be boolean' ";
          }
          if (it.opts.verbose) {
            out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        var __err = out;
        out = $$outStack.pop();
        if (!it.compositeRule && $breakOnError) {
          if (it.async) {
            out += " throw new ValidationError([" + __err + "]); ";
          } else {
            out += " validate.errors = [" + __err + "]; return false; ";
          }
        } else {
          out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        }
        out += " } else if ( ";
        if ($isData) {
          out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'number') || ";
        }
        out += " " + $exclType + " == 'number' ? ( (" + $exclusive + " = " + $schemaValue + " === undefined || " + $schemaValueExcl + " " + $op + "= " + $schemaValue + ") ? " + $data + " " + $notOp + "= " + $schemaValueExcl + " : " + $data + " " + $notOp + " " + $schemaValue + " ) : ( (" + $exclusive + " = " + $schemaValueExcl + " === true) ? " + $data + " " + $notOp + "= " + $schemaValue + " : " + $data + " " + $notOp + " " + $schemaValue + " ) || " + $data + " !== " + $data + ") { var op" + $lvl + " = " + $exclusive + " ? '" + $op + "' : '" + $op + "='; ";
        if ($schema === void 0) {
          $errorKeyword = $exclusiveKeyword;
          $errSchemaPath = it.errSchemaPath + "/" + $exclusiveKeyword;
          $schemaValue = $schemaValueExcl;
          $isData = $isDataExcl;
        }
      } else {
        var $exclIsNumber = typeof $schemaExcl == "number", $opStr = $op;
        if ($exclIsNumber && $isData) {
          var $opExpr = "'" + $opStr + "'";
          out += " if ( ";
          if ($isData) {
            out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'number') || ";
          }
          out += " ( " + $schemaValue + " === undefined || " + $schemaExcl + " " + $op + "= " + $schemaValue + " ? " + $data + " " + $notOp + "= " + $schemaExcl + " : " + $data + " " + $notOp + " " + $schemaValue + " ) || " + $data + " !== " + $data + ") { ";
        } else {
          if ($exclIsNumber && $schema === void 0) {
            $exclusive = true;
            $errorKeyword = $exclusiveKeyword;
            $errSchemaPath = it.errSchemaPath + "/" + $exclusiveKeyword;
            $schemaValue = $schemaExcl;
            $notOp += "=";
          } else {
            if ($exclIsNumber) $schemaValue = Math[$isMax ? "min" : "max"]($schemaExcl, $schema);
            if ($schemaExcl === ($exclIsNumber ? $schemaValue : true)) {
              $exclusive = true;
              $errorKeyword = $exclusiveKeyword;
              $errSchemaPath = it.errSchemaPath + "/" + $exclusiveKeyword;
              $notOp += "=";
            } else {
              $exclusive = false;
              $opStr += "=";
            }
          }
          var $opExpr = "'" + $opStr + "'";
          out += " if ( ";
          if ($isData) {
            out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'number') || ";
          }
          out += " " + $data + " " + $notOp + " " + $schemaValue + " || " + $data + " !== " + $data + ") { ";
        }
      }
      $errorKeyword = $errorKeyword || $keyword;
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it.createErrors !== false) {
        out += " { keyword: '" + ($errorKeyword || "_limit") + "' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { comparison: " + $opExpr + ", limit: " + $schemaValue + ", exclusive: " + $exclusive + " } ";
        if (it.opts.messages !== false) {
          out += " , message: 'should be " + $opStr + " ";
          if ($isData) {
            out += "' + " + $schemaValue;
          } else {
            out += "" + $schemaValue + "'";
          }
        }
        if (it.opts.verbose) {
          out += " , schema:  ";
          if ($isData) {
            out += "validate.schema" + $schemaPath;
          } else {
            out += "" + $schema;
          }
          out += "         , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it.compositeRule && $breakOnError) {
        if (it.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += " } ";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/_limitItems.js
var require_limitItems = __commonJS({
  "node_modules/ajv/lib/dotjs/_limitItems.js"(exports, module) {
    "use strict";
    module.exports = function generate__limitItems(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $errorKeyword;
      var $data = "data" + ($dataLvl || "");
      var $isData = it.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it.util.getData($schema.$data, $dataLvl, it.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      if (!($isData || typeof $schema == "number")) {
        throw new Error($keyword + " must be number");
      }
      var $op = $keyword == "maxItems" ? ">" : "<";
      out += "if ( ";
      if ($isData) {
        out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'number') || ";
      }
      out += " " + $data + ".length " + $op + " " + $schemaValue + ") { ";
      var $errorKeyword = $keyword;
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it.createErrors !== false) {
        out += " { keyword: '" + ($errorKeyword || "_limitItems") + "' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { limit: " + $schemaValue + " } ";
        if (it.opts.messages !== false) {
          out += " , message: 'should NOT have ";
          if ($keyword == "maxItems") {
            out += "more";
          } else {
            out += "fewer";
          }
          out += " than ";
          if ($isData) {
            out += "' + " + $schemaValue + " + '";
          } else {
            out += "" + $schema;
          }
          out += " items' ";
        }
        if (it.opts.verbose) {
          out += " , schema:  ";
          if ($isData) {
            out += "validate.schema" + $schemaPath;
          } else {
            out += "" + $schema;
          }
          out += "         , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it.compositeRule && $breakOnError) {
        if (it.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += "} ";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/_limitLength.js
var require_limitLength = __commonJS({
  "node_modules/ajv/lib/dotjs/_limitLength.js"(exports, module) {
    "use strict";
    module.exports = function generate__limitLength(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $errorKeyword;
      var $data = "data" + ($dataLvl || "");
      var $isData = it.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it.util.getData($schema.$data, $dataLvl, it.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      if (!($isData || typeof $schema == "number")) {
        throw new Error($keyword + " must be number");
      }
      var $op = $keyword == "maxLength" ? ">" : "<";
      out += "if ( ";
      if ($isData) {
        out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'number') || ";
      }
      if (it.opts.unicode === false) {
        out += " " + $data + ".length ";
      } else {
        out += " ucs2length(" + $data + ") ";
      }
      out += " " + $op + " " + $schemaValue + ") { ";
      var $errorKeyword = $keyword;
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it.createErrors !== false) {
        out += " { keyword: '" + ($errorKeyword || "_limitLength") + "' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { limit: " + $schemaValue + " } ";
        if (it.opts.messages !== false) {
          out += " , message: 'should NOT be ";
          if ($keyword == "maxLength") {
            out += "longer";
          } else {
            out += "shorter";
          }
          out += " than ";
          if ($isData) {
            out += "' + " + $schemaValue + " + '";
          } else {
            out += "" + $schema;
          }
          out += " characters' ";
        }
        if (it.opts.verbose) {
          out += " , schema:  ";
          if ($isData) {
            out += "validate.schema" + $schemaPath;
          } else {
            out += "" + $schema;
          }
          out += "         , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it.compositeRule && $breakOnError) {
        if (it.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += "} ";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/_limitProperties.js
var require_limitProperties = __commonJS({
  "node_modules/ajv/lib/dotjs/_limitProperties.js"(exports, module) {
    "use strict";
    module.exports = function generate__limitProperties(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $errorKeyword;
      var $data = "data" + ($dataLvl || "");
      var $isData = it.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it.util.getData($schema.$data, $dataLvl, it.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      if (!($isData || typeof $schema == "number")) {
        throw new Error($keyword + " must be number");
      }
      var $op = $keyword == "maxProperties" ? ">" : "<";
      out += "if ( ";
      if ($isData) {
        out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'number') || ";
      }
      out += " Object.keys(" + $data + ").length " + $op + " " + $schemaValue + ") { ";
      var $errorKeyword = $keyword;
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it.createErrors !== false) {
        out += " { keyword: '" + ($errorKeyword || "_limitProperties") + "' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { limit: " + $schemaValue + " } ";
        if (it.opts.messages !== false) {
          out += " , message: 'should NOT have ";
          if ($keyword == "maxProperties") {
            out += "more";
          } else {
            out += "fewer";
          }
          out += " than ";
          if ($isData) {
            out += "' + " + $schemaValue + " + '";
          } else {
            out += "" + $schema;
          }
          out += " properties' ";
        }
        if (it.opts.verbose) {
          out += " , schema:  ";
          if ($isData) {
            out += "validate.schema" + $schemaPath;
          } else {
            out += "" + $schema;
          }
          out += "         , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it.compositeRule && $breakOnError) {
        if (it.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += "} ";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/multipleOf.js
var require_multipleOf = __commonJS({
  "node_modules/ajv/lib/dotjs/multipleOf.js"(exports, module) {
    "use strict";
    module.exports = function generate_multipleOf(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $isData = it.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it.util.getData($schema.$data, $dataLvl, it.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      if (!($isData || typeof $schema == "number")) {
        throw new Error($keyword + " must be number");
      }
      out += "var division" + $lvl + ";if (";
      if ($isData) {
        out += " " + $schemaValue + " !== undefined && ( typeof " + $schemaValue + " != 'number' || ";
      }
      out += " (division" + $lvl + " = " + $data + " / " + $schemaValue + ", ";
      if (it.opts.multipleOfPrecision) {
        out += " Math.abs(Math.round(division" + $lvl + ") - division" + $lvl + ") > 1e-" + it.opts.multipleOfPrecision + " ";
      } else {
        out += " division" + $lvl + " !== parseInt(division" + $lvl + ") ";
      }
      out += " ) ";
      if ($isData) {
        out += "  )  ";
      }
      out += " ) {   ";
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it.createErrors !== false) {
        out += " { keyword: 'multipleOf' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { multipleOf: " + $schemaValue + " } ";
        if (it.opts.messages !== false) {
          out += " , message: 'should be multiple of ";
          if ($isData) {
            out += "' + " + $schemaValue;
          } else {
            out += "" + $schemaValue + "'";
          }
        }
        if (it.opts.verbose) {
          out += " , schema:  ";
          if ($isData) {
            out += "validate.schema" + $schemaPath;
          } else {
            out += "" + $schema;
          }
          out += "         , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it.compositeRule && $breakOnError) {
        if (it.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += "} ";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/not.js
var require_not = __commonJS({
  "node_modules/ajv/lib/dotjs/not.js"(exports, module) {
    "use strict";
    module.exports = function generate_not(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $errs = "errs__" + $lvl;
      var $it = it.util.copy(it);
      $it.level++;
      var $nextValid = "valid" + $it.level;
      if (it.opts.strictKeywords ? typeof $schema == "object" && Object.keys($schema).length > 0 || $schema === false : it.util.schemaHasRules($schema, it.RULES.all)) {
        $it.schema = $schema;
        $it.schemaPath = $schemaPath;
        $it.errSchemaPath = $errSchemaPath;
        out += " var " + $errs + " = errors;  ";
        var $wasComposite = it.compositeRule;
        it.compositeRule = $it.compositeRule = true;
        $it.createErrors = false;
        var $allErrorsOption;
        if ($it.opts.allErrors) {
          $allErrorsOption = $it.opts.allErrors;
          $it.opts.allErrors = false;
        }
        out += " " + it.validate($it) + " ";
        $it.createErrors = true;
        if ($allErrorsOption) $it.opts.allErrors = $allErrorsOption;
        it.compositeRule = $it.compositeRule = $wasComposite;
        out += " if (" + $nextValid + ") {   ";
        var $$outStack = $$outStack || [];
        $$outStack.push(out);
        out = "";
        if (it.createErrors !== false) {
          out += " { keyword: 'not' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: {} ";
          if (it.opts.messages !== false) {
            out += " , message: 'should NOT be valid' ";
          }
          if (it.opts.verbose) {
            out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        var __err = out;
        out = $$outStack.pop();
        if (!it.compositeRule && $breakOnError) {
          if (it.async) {
            out += " throw new ValidationError([" + __err + "]); ";
          } else {
            out += " validate.errors = [" + __err + "]; return false; ";
          }
        } else {
          out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        }
        out += " } else {  errors = " + $errs + "; if (vErrors !== null) { if (" + $errs + ") vErrors.length = " + $errs + "; else vErrors = null; } ";
        if (it.opts.allErrors) {
          out += " } ";
        }
      } else {
        out += "  var err =   ";
        if (it.createErrors !== false) {
          out += " { keyword: 'not' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: {} ";
          if (it.opts.messages !== false) {
            out += " , message: 'should NOT be valid' ";
          }
          if (it.opts.verbose) {
            out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        if ($breakOnError) {
          out += " if (false) { ";
        }
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/oneOf.js
var require_oneOf = __commonJS({
  "node_modules/ajv/lib/dotjs/oneOf.js"(exports, module) {
    "use strict";
    module.exports = function generate_oneOf(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $errs = "errs__" + $lvl;
      var $it = it.util.copy(it);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $currentBaseId = $it.baseId, $prevValid = "prevValid" + $lvl, $passingSchemas = "passingSchemas" + $lvl;
      out += "var " + $errs + " = errors , " + $prevValid + " = false , " + $valid + " = false , " + $passingSchemas + " = null; ";
      var $wasComposite = it.compositeRule;
      it.compositeRule = $it.compositeRule = true;
      var arr1 = $schema;
      if (arr1) {
        var $sch, $i = -1, l1 = arr1.length - 1;
        while ($i < l1) {
          $sch = arr1[$i += 1];
          if (it.opts.strictKeywords ? typeof $sch == "object" && Object.keys($sch).length > 0 || $sch === false : it.util.schemaHasRules($sch, it.RULES.all)) {
            $it.schema = $sch;
            $it.schemaPath = $schemaPath + "[" + $i + "]";
            $it.errSchemaPath = $errSchemaPath + "/" + $i;
            out += "  " + it.validate($it) + " ";
            $it.baseId = $currentBaseId;
          } else {
            out += " var " + $nextValid + " = true; ";
          }
          if ($i) {
            out += " if (" + $nextValid + " && " + $prevValid + ") { " + $valid + " = false; " + $passingSchemas + " = [" + $passingSchemas + ", " + $i + "]; } else { ";
            $closingBraces += "}";
          }
          out += " if (" + $nextValid + ") { " + $valid + " = " + $prevValid + " = true; " + $passingSchemas + " = " + $i + "; }";
        }
      }
      it.compositeRule = $it.compositeRule = $wasComposite;
      out += "" + $closingBraces + "if (!" + $valid + ") {   var err =   ";
      if (it.createErrors !== false) {
        out += " { keyword: 'oneOf' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { passingSchemas: " + $passingSchemas + " } ";
        if (it.opts.messages !== false) {
          out += " , message: 'should match exactly one schema in oneOf' ";
        }
        if (it.opts.verbose) {
          out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      if (!it.compositeRule && $breakOnError) {
        if (it.async) {
          out += " throw new ValidationError(vErrors); ";
        } else {
          out += " validate.errors = vErrors; return false; ";
        }
      }
      out += "} else {  errors = " + $errs + "; if (vErrors !== null) { if (" + $errs + ") vErrors.length = " + $errs + "; else vErrors = null; }";
      if (it.opts.allErrors) {
        out += " } ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/pattern.js
var require_pattern = __commonJS({
  "node_modules/ajv/lib/dotjs/pattern.js"(exports, module) {
    "use strict";
    module.exports = function generate_pattern(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $isData = it.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it.util.getData($schema.$data, $dataLvl, it.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      var $regExpCode = it.opts.regExp ? "regExp" : "new RegExp";
      if ($isData) {
        out += " var " + $valid + " = true; try { " + $valid + " = " + $regExpCode + "(" + $schemaValue + ").test(" + $data + "); } catch(e) { " + $valid + " = false; } if ( ";
        if ($isData) {
          out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'string') || ";
        }
        out += " !" + $valid + ") {";
      } else {
        var $regexp = it.usePattern($schema);
        out += " if ( ";
        if ($isData) {
          out += " (" + $schemaValue + " !== undefined && typeof " + $schemaValue + " != 'string') || ";
        }
        out += " !" + $regexp + ".test(" + $data + ") ) {";
      }
      var $$outStack = $$outStack || [];
      $$outStack.push(out);
      out = "";
      if (it.createErrors !== false) {
        out += " { keyword: 'pattern' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { pattern:  ";
        if ($isData) {
          out += "" + $schemaValue;
        } else {
          out += "" + it.util.toQuotedString($schema);
        }
        out += "  } ";
        if (it.opts.messages !== false) {
          out += ` , message: 'should match pattern "`;
          if ($isData) {
            out += "' + " + $schemaValue + " + '";
          } else {
            out += "" + it.util.escapeQuotes($schema);
          }
          out += `"' `;
        }
        if (it.opts.verbose) {
          out += " , schema:  ";
          if ($isData) {
            out += "validate.schema" + $schemaPath;
          } else {
            out += "" + it.util.toQuotedString($schema);
          }
          out += "         , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
        }
        out += " } ";
      } else {
        out += " {} ";
      }
      var __err = out;
      out = $$outStack.pop();
      if (!it.compositeRule && $breakOnError) {
        if (it.async) {
          out += " throw new ValidationError([" + __err + "]); ";
        } else {
          out += " validate.errors = [" + __err + "]; return false; ";
        }
      } else {
        out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
      }
      out += "} ";
      if ($breakOnError) {
        out += " else { ";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/properties.js
var require_properties = __commonJS({
  "node_modules/ajv/lib/dotjs/properties.js"(exports, module) {
    "use strict";
    module.exports = function generate_properties(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $errs = "errs__" + $lvl;
      var $it = it.util.copy(it);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      var $key = "key" + $lvl, $idx = "idx" + $lvl, $dataNxt = $it.dataLevel = it.dataLevel + 1, $nextData = "data" + $dataNxt, $dataProperties = "dataProperties" + $lvl;
      var $schemaKeys = Object.keys($schema || {}).filter(notProto), $pProperties = it.schema.patternProperties || {}, $pPropertyKeys = Object.keys($pProperties).filter(notProto), $aProperties = it.schema.additionalProperties, $someProperties = $schemaKeys.length || $pPropertyKeys.length, $noAdditional = $aProperties === false, $additionalIsSchema = typeof $aProperties == "object" && Object.keys($aProperties).length, $removeAdditional = it.opts.removeAdditional, $checkAdditional = $noAdditional || $additionalIsSchema || $removeAdditional, $ownProperties = it.opts.ownProperties, $currentBaseId = it.baseId;
      var $required = it.schema.required;
      if ($required && !(it.opts.$data && $required.$data) && $required.length < it.opts.loopRequired) {
        var $requiredHash = it.util.toHash($required);
      }
      function notProto(p) {
        return p !== "__proto__";
      }
      out += "var " + $errs + " = errors;var " + $nextValid + " = true;";
      if ($ownProperties) {
        out += " var " + $dataProperties + " = undefined;";
      }
      if ($checkAdditional) {
        if ($ownProperties) {
          out += " " + $dataProperties + " = " + $dataProperties + " || Object.keys(" + $data + "); for (var " + $idx + "=0; " + $idx + "<" + $dataProperties + ".length; " + $idx + "++) { var " + $key + " = " + $dataProperties + "[" + $idx + "]; ";
        } else {
          out += " for (var " + $key + " in " + $data + ") { ";
        }
        if ($someProperties) {
          out += " var isAdditional" + $lvl + " = !(false ";
          if ($schemaKeys.length) {
            if ($schemaKeys.length > 8) {
              out += " || validate.schema" + $schemaPath + ".hasOwnProperty(" + $key + ") ";
            } else {
              var arr1 = $schemaKeys;
              if (arr1) {
                var $propertyKey, i1 = -1, l1 = arr1.length - 1;
                while (i1 < l1) {
                  $propertyKey = arr1[i1 += 1];
                  out += " || " + $key + " == " + it.util.toQuotedString($propertyKey) + " ";
                }
              }
            }
          }
          if ($pPropertyKeys.length) {
            var arr2 = $pPropertyKeys;
            if (arr2) {
              var $pProperty, $i = -1, l2 = arr2.length - 1;
              while ($i < l2) {
                $pProperty = arr2[$i += 1];
                out += " || " + it.usePattern($pProperty) + ".test(" + $key + ") ";
              }
            }
          }
          out += " ); if (isAdditional" + $lvl + ") { ";
        }
        if ($removeAdditional == "all") {
          out += " delete " + $data + "[" + $key + "]; ";
        } else {
          var $currentErrorPath = it.errorPath;
          var $additionalProperty = "' + " + $key + " + '";
          if (it.opts._errorDataPathProperty) {
            it.errorPath = it.util.getPathExpr(it.errorPath, $key, it.opts.jsonPointers);
          }
          if ($noAdditional) {
            if ($removeAdditional) {
              out += " delete " + $data + "[" + $key + "]; ";
            } else {
              out += " " + $nextValid + " = false; ";
              var $currErrSchemaPath = $errSchemaPath;
              $errSchemaPath = it.errSchemaPath + "/additionalProperties";
              var $$outStack = $$outStack || [];
              $$outStack.push(out);
              out = "";
              if (it.createErrors !== false) {
                out += " { keyword: 'additionalProperties' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { additionalProperty: '" + $additionalProperty + "' } ";
                if (it.opts.messages !== false) {
                  out += " , message: '";
                  if (it.opts._errorDataPathProperty) {
                    out += "is an invalid additional property";
                  } else {
                    out += "should NOT have additional properties";
                  }
                  out += "' ";
                }
                if (it.opts.verbose) {
                  out += " , schema: false , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
                }
                out += " } ";
              } else {
                out += " {} ";
              }
              var __err = out;
              out = $$outStack.pop();
              if (!it.compositeRule && $breakOnError) {
                if (it.async) {
                  out += " throw new ValidationError([" + __err + "]); ";
                } else {
                  out += " validate.errors = [" + __err + "]; return false; ";
                }
              } else {
                out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
              }
              $errSchemaPath = $currErrSchemaPath;
              if ($breakOnError) {
                out += " break; ";
              }
            }
          } else if ($additionalIsSchema) {
            if ($removeAdditional == "failing") {
              out += " var " + $errs + " = errors;  ";
              var $wasComposite = it.compositeRule;
              it.compositeRule = $it.compositeRule = true;
              $it.schema = $aProperties;
              $it.schemaPath = it.schemaPath + ".additionalProperties";
              $it.errSchemaPath = it.errSchemaPath + "/additionalProperties";
              $it.errorPath = it.opts._errorDataPathProperty ? it.errorPath : it.util.getPathExpr(it.errorPath, $key, it.opts.jsonPointers);
              var $passData = $data + "[" + $key + "]";
              $it.dataPathArr[$dataNxt] = $key;
              var $code = it.validate($it);
              $it.baseId = $currentBaseId;
              if (it.util.varOccurences($code, $nextData) < 2) {
                out += " " + it.util.varReplace($code, $nextData, $passData) + " ";
              } else {
                out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
              }
              out += " if (!" + $nextValid + ") { errors = " + $errs + "; if (validate.errors !== null) { if (errors) validate.errors.length = errors; else validate.errors = null; } delete " + $data + "[" + $key + "]; }  ";
              it.compositeRule = $it.compositeRule = $wasComposite;
            } else {
              $it.schema = $aProperties;
              $it.schemaPath = it.schemaPath + ".additionalProperties";
              $it.errSchemaPath = it.errSchemaPath + "/additionalProperties";
              $it.errorPath = it.opts._errorDataPathProperty ? it.errorPath : it.util.getPathExpr(it.errorPath, $key, it.opts.jsonPointers);
              var $passData = $data + "[" + $key + "]";
              $it.dataPathArr[$dataNxt] = $key;
              var $code = it.validate($it);
              $it.baseId = $currentBaseId;
              if (it.util.varOccurences($code, $nextData) < 2) {
                out += " " + it.util.varReplace($code, $nextData, $passData) + " ";
              } else {
                out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
              }
              if ($breakOnError) {
                out += " if (!" + $nextValid + ") break; ";
              }
            }
          }
          it.errorPath = $currentErrorPath;
        }
        if ($someProperties) {
          out += " } ";
        }
        out += " }  ";
        if ($breakOnError) {
          out += " if (" + $nextValid + ") { ";
          $closingBraces += "}";
        }
      }
      var $useDefaults = it.opts.useDefaults && !it.compositeRule;
      if ($schemaKeys.length) {
        var arr3 = $schemaKeys;
        if (arr3) {
          var $propertyKey, i3 = -1, l3 = arr3.length - 1;
          while (i3 < l3) {
            $propertyKey = arr3[i3 += 1];
            var $sch = $schema[$propertyKey];
            if (it.opts.strictKeywords ? typeof $sch == "object" && Object.keys($sch).length > 0 || $sch === false : it.util.schemaHasRules($sch, it.RULES.all)) {
              var $prop = it.util.getProperty($propertyKey), $passData = $data + $prop, $hasDefault = $useDefaults && $sch.default !== void 0;
              $it.schema = $sch;
              $it.schemaPath = $schemaPath + $prop;
              $it.errSchemaPath = $errSchemaPath + "/" + it.util.escapeFragment($propertyKey);
              $it.errorPath = it.util.getPath(it.errorPath, $propertyKey, it.opts.jsonPointers);
              $it.dataPathArr[$dataNxt] = it.util.toQuotedString($propertyKey);
              var $code = it.validate($it);
              $it.baseId = $currentBaseId;
              if (it.util.varOccurences($code, $nextData) < 2) {
                $code = it.util.varReplace($code, $nextData, $passData);
                var $useData = $passData;
              } else {
                var $useData = $nextData;
                out += " var " + $nextData + " = " + $passData + "; ";
              }
              if ($hasDefault) {
                out += " " + $code + " ";
              } else {
                if ($requiredHash && $requiredHash[$propertyKey]) {
                  out += " if ( " + $useData + " === undefined ";
                  if ($ownProperties) {
                    out += " || ! Object.prototype.hasOwnProperty.call(" + $data + ", '" + it.util.escapeQuotes($propertyKey) + "') ";
                  }
                  out += ") { " + $nextValid + " = false; ";
                  var $currentErrorPath = it.errorPath, $currErrSchemaPath = $errSchemaPath, $missingProperty = it.util.escapeQuotes($propertyKey);
                  if (it.opts._errorDataPathProperty) {
                    it.errorPath = it.util.getPath($currentErrorPath, $propertyKey, it.opts.jsonPointers);
                  }
                  $errSchemaPath = it.errSchemaPath + "/required";
                  var $$outStack = $$outStack || [];
                  $$outStack.push(out);
                  out = "";
                  if (it.createErrors !== false) {
                    out += " { keyword: 'required' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { missingProperty: '" + $missingProperty + "' } ";
                    if (it.opts.messages !== false) {
                      out += " , message: '";
                      if (it.opts._errorDataPathProperty) {
                        out += "is a required property";
                      } else {
                        out += "should have required property \\'" + $missingProperty + "\\'";
                      }
                      out += "' ";
                    }
                    if (it.opts.verbose) {
                      out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
                    }
                    out += " } ";
                  } else {
                    out += " {} ";
                  }
                  var __err = out;
                  out = $$outStack.pop();
                  if (!it.compositeRule && $breakOnError) {
                    if (it.async) {
                      out += " throw new ValidationError([" + __err + "]); ";
                    } else {
                      out += " validate.errors = [" + __err + "]; return false; ";
                    }
                  } else {
                    out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
                  }
                  $errSchemaPath = $currErrSchemaPath;
                  it.errorPath = $currentErrorPath;
                  out += " } else { ";
                } else {
                  if ($breakOnError) {
                    out += " if ( " + $useData + " === undefined ";
                    if ($ownProperties) {
                      out += " || ! Object.prototype.hasOwnProperty.call(" + $data + ", '" + it.util.escapeQuotes($propertyKey) + "') ";
                    }
                    out += ") { " + $nextValid + " = true; } else { ";
                  } else {
                    out += " if (" + $useData + " !== undefined ";
                    if ($ownProperties) {
                      out += " &&   Object.prototype.hasOwnProperty.call(" + $data + ", '" + it.util.escapeQuotes($propertyKey) + "') ";
                    }
                    out += " ) { ";
                  }
                }
                out += " " + $code + " } ";
              }
            }
            if ($breakOnError) {
              out += " if (" + $nextValid + ") { ";
              $closingBraces += "}";
            }
          }
        }
      }
      if ($pPropertyKeys.length) {
        var arr4 = $pPropertyKeys;
        if (arr4) {
          var $pProperty, i4 = -1, l4 = arr4.length - 1;
          while (i4 < l4) {
            $pProperty = arr4[i4 += 1];
            var $sch = $pProperties[$pProperty];
            if (it.opts.strictKeywords ? typeof $sch == "object" && Object.keys($sch).length > 0 || $sch === false : it.util.schemaHasRules($sch, it.RULES.all)) {
              $it.schema = $sch;
              $it.schemaPath = it.schemaPath + ".patternProperties" + it.util.getProperty($pProperty);
              $it.errSchemaPath = it.errSchemaPath + "/patternProperties/" + it.util.escapeFragment($pProperty);
              if ($ownProperties) {
                out += " " + $dataProperties + " = " + $dataProperties + " || Object.keys(" + $data + "); for (var " + $idx + "=0; " + $idx + "<" + $dataProperties + ".length; " + $idx + "++) { var " + $key + " = " + $dataProperties + "[" + $idx + "]; ";
              } else {
                out += " for (var " + $key + " in " + $data + ") { ";
              }
              out += " if (" + it.usePattern($pProperty) + ".test(" + $key + ")) { ";
              $it.errorPath = it.util.getPathExpr(it.errorPath, $key, it.opts.jsonPointers);
              var $passData = $data + "[" + $key + "]";
              $it.dataPathArr[$dataNxt] = $key;
              var $code = it.validate($it);
              $it.baseId = $currentBaseId;
              if (it.util.varOccurences($code, $nextData) < 2) {
                out += " " + it.util.varReplace($code, $nextData, $passData) + " ";
              } else {
                out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
              }
              if ($breakOnError) {
                out += " if (!" + $nextValid + ") break; ";
              }
              out += " } ";
              if ($breakOnError) {
                out += " else " + $nextValid + " = true; ";
              }
              out += " }  ";
              if ($breakOnError) {
                out += " if (" + $nextValid + ") { ";
                $closingBraces += "}";
              }
            }
          }
        }
      }
      if ($breakOnError) {
        out += " " + $closingBraces + " if (" + $errs + " == errors) {";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/propertyNames.js
var require_propertyNames = __commonJS({
  "node_modules/ajv/lib/dotjs/propertyNames.js"(exports, module) {
    "use strict";
    module.exports = function generate_propertyNames(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $errs = "errs__" + $lvl;
      var $it = it.util.copy(it);
      var $closingBraces = "";
      $it.level++;
      var $nextValid = "valid" + $it.level;
      out += "var " + $errs + " = errors;";
      if (it.opts.strictKeywords ? typeof $schema == "object" && Object.keys($schema).length > 0 || $schema === false : it.util.schemaHasRules($schema, it.RULES.all)) {
        $it.schema = $schema;
        $it.schemaPath = $schemaPath;
        $it.errSchemaPath = $errSchemaPath;
        var $key = "key" + $lvl, $idx = "idx" + $lvl, $i = "i" + $lvl, $invalidName = "' + " + $key + " + '", $dataNxt = $it.dataLevel = it.dataLevel + 1, $nextData = "data" + $dataNxt, $dataProperties = "dataProperties" + $lvl, $ownProperties = it.opts.ownProperties, $currentBaseId = it.baseId;
        if ($ownProperties) {
          out += " var " + $dataProperties + " = undefined; ";
        }
        if ($ownProperties) {
          out += " " + $dataProperties + " = " + $dataProperties + " || Object.keys(" + $data + "); for (var " + $idx + "=0; " + $idx + "<" + $dataProperties + ".length; " + $idx + "++) { var " + $key + " = " + $dataProperties + "[" + $idx + "]; ";
        } else {
          out += " for (var " + $key + " in " + $data + ") { ";
        }
        out += " var startErrs" + $lvl + " = errors; ";
        var $passData = $key;
        var $wasComposite = it.compositeRule;
        it.compositeRule = $it.compositeRule = true;
        var $code = it.validate($it);
        $it.baseId = $currentBaseId;
        if (it.util.varOccurences($code, $nextData) < 2) {
          out += " " + it.util.varReplace($code, $nextData, $passData) + " ";
        } else {
          out += " var " + $nextData + " = " + $passData + "; " + $code + " ";
        }
        it.compositeRule = $it.compositeRule = $wasComposite;
        out += " if (!" + $nextValid + ") { for (var " + $i + "=startErrs" + $lvl + "; " + $i + "<errors; " + $i + "++) { vErrors[" + $i + "].propertyName = " + $key + "; }   var err =   ";
        if (it.createErrors !== false) {
          out += " { keyword: 'propertyNames' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { propertyName: '" + $invalidName + "' } ";
          if (it.opts.messages !== false) {
            out += " , message: 'property name \\'" + $invalidName + "\\' is invalid' ";
          }
          if (it.opts.verbose) {
            out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        if (!it.compositeRule && $breakOnError) {
          if (it.async) {
            out += " throw new ValidationError(vErrors); ";
          } else {
            out += " validate.errors = vErrors; return false; ";
          }
        }
        if ($breakOnError) {
          out += " break; ";
        }
        out += " } }";
      }
      if ($breakOnError) {
        out += " " + $closingBraces + " if (" + $errs + " == errors) {";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/required.js
var require_required = __commonJS({
  "node_modules/ajv/lib/dotjs/required.js"(exports, module) {
    "use strict";
    module.exports = function generate_required(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $isData = it.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it.util.getData($schema.$data, $dataLvl, it.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      var $vSchema = "schema" + $lvl;
      if (!$isData) {
        if ($schema.length < it.opts.loopRequired && it.schema.properties && Object.keys(it.schema.properties).length) {
          var $required = [];
          var arr1 = $schema;
          if (arr1) {
            var $property, i1 = -1, l1 = arr1.length - 1;
            while (i1 < l1) {
              $property = arr1[i1 += 1];
              var $propertySch = it.schema.properties[$property];
              if (!($propertySch && (it.opts.strictKeywords ? typeof $propertySch == "object" && Object.keys($propertySch).length > 0 || $propertySch === false : it.util.schemaHasRules($propertySch, it.RULES.all)))) {
                $required[$required.length] = $property;
              }
            }
          }
        } else {
          var $required = $schema;
        }
      }
      if ($isData || $required.length) {
        var $currentErrorPath = it.errorPath, $loopRequired = $isData || $required.length >= it.opts.loopRequired, $ownProperties = it.opts.ownProperties;
        if ($breakOnError) {
          out += " var missing" + $lvl + "; ";
          if ($loopRequired) {
            if (!$isData) {
              out += " var " + $vSchema + " = validate.schema" + $schemaPath + "; ";
            }
            var $i = "i" + $lvl, $propertyPath = "schema" + $lvl + "[" + $i + "]", $missingProperty = "' + " + $propertyPath + " + '";
            if (it.opts._errorDataPathProperty) {
              it.errorPath = it.util.getPathExpr($currentErrorPath, $propertyPath, it.opts.jsonPointers);
            }
            out += " var " + $valid + " = true; ";
            if ($isData) {
              out += " if (schema" + $lvl + " === undefined) " + $valid + " = true; else if (!Array.isArray(schema" + $lvl + ")) " + $valid + " = false; else {";
            }
            out += " for (var " + $i + " = 0; " + $i + " < " + $vSchema + ".length; " + $i + "++) { " + $valid + " = " + $data + "[" + $vSchema + "[" + $i + "]] !== undefined ";
            if ($ownProperties) {
              out += " &&   Object.prototype.hasOwnProperty.call(" + $data + ", " + $vSchema + "[" + $i + "]) ";
            }
            out += "; if (!" + $valid + ") break; } ";
            if ($isData) {
              out += "  }  ";
            }
            out += "  if (!" + $valid + ") {   ";
            var $$outStack = $$outStack || [];
            $$outStack.push(out);
            out = "";
            if (it.createErrors !== false) {
              out += " { keyword: 'required' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { missingProperty: '" + $missingProperty + "' } ";
              if (it.opts.messages !== false) {
                out += " , message: '";
                if (it.opts._errorDataPathProperty) {
                  out += "is a required property";
                } else {
                  out += "should have required property \\'" + $missingProperty + "\\'";
                }
                out += "' ";
              }
              if (it.opts.verbose) {
                out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
              }
              out += " } ";
            } else {
              out += " {} ";
            }
            var __err = out;
            out = $$outStack.pop();
            if (!it.compositeRule && $breakOnError) {
              if (it.async) {
                out += " throw new ValidationError([" + __err + "]); ";
              } else {
                out += " validate.errors = [" + __err + "]; return false; ";
              }
            } else {
              out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
            }
            out += " } else { ";
          } else {
            out += " if ( ";
            var arr2 = $required;
            if (arr2) {
              var $propertyKey, $i = -1, l2 = arr2.length - 1;
              while ($i < l2) {
                $propertyKey = arr2[$i += 1];
                if ($i) {
                  out += " || ";
                }
                var $prop = it.util.getProperty($propertyKey), $useData = $data + $prop;
                out += " ( ( " + $useData + " === undefined ";
                if ($ownProperties) {
                  out += " || ! Object.prototype.hasOwnProperty.call(" + $data + ", '" + it.util.escapeQuotes($propertyKey) + "') ";
                }
                out += ") && (missing" + $lvl + " = " + it.util.toQuotedString(it.opts.jsonPointers ? $propertyKey : $prop) + ") ) ";
              }
            }
            out += ") {  ";
            var $propertyPath = "missing" + $lvl, $missingProperty = "' + " + $propertyPath + " + '";
            if (it.opts._errorDataPathProperty) {
              it.errorPath = it.opts.jsonPointers ? it.util.getPathExpr($currentErrorPath, $propertyPath, true) : $currentErrorPath + " + " + $propertyPath;
            }
            var $$outStack = $$outStack || [];
            $$outStack.push(out);
            out = "";
            if (it.createErrors !== false) {
              out += " { keyword: 'required' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { missingProperty: '" + $missingProperty + "' } ";
              if (it.opts.messages !== false) {
                out += " , message: '";
                if (it.opts._errorDataPathProperty) {
                  out += "is a required property";
                } else {
                  out += "should have required property \\'" + $missingProperty + "\\'";
                }
                out += "' ";
              }
              if (it.opts.verbose) {
                out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
              }
              out += " } ";
            } else {
              out += " {} ";
            }
            var __err = out;
            out = $$outStack.pop();
            if (!it.compositeRule && $breakOnError) {
              if (it.async) {
                out += " throw new ValidationError([" + __err + "]); ";
              } else {
                out += " validate.errors = [" + __err + "]; return false; ";
              }
            } else {
              out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
            }
            out += " } else { ";
          }
        } else {
          if ($loopRequired) {
            if (!$isData) {
              out += " var " + $vSchema + " = validate.schema" + $schemaPath + "; ";
            }
            var $i = "i" + $lvl, $propertyPath = "schema" + $lvl + "[" + $i + "]", $missingProperty = "' + " + $propertyPath + " + '";
            if (it.opts._errorDataPathProperty) {
              it.errorPath = it.util.getPathExpr($currentErrorPath, $propertyPath, it.opts.jsonPointers);
            }
            if ($isData) {
              out += " if (" + $vSchema + " && !Array.isArray(" + $vSchema + ")) {  var err =   ";
              if (it.createErrors !== false) {
                out += " { keyword: 'required' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { missingProperty: '" + $missingProperty + "' } ";
                if (it.opts.messages !== false) {
                  out += " , message: '";
                  if (it.opts._errorDataPathProperty) {
                    out += "is a required property";
                  } else {
                    out += "should have required property \\'" + $missingProperty + "\\'";
                  }
                  out += "' ";
                }
                if (it.opts.verbose) {
                  out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
                }
                out += " } ";
              } else {
                out += " {} ";
              }
              out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; } else if (" + $vSchema + " !== undefined) { ";
            }
            out += " for (var " + $i + " = 0; " + $i + " < " + $vSchema + ".length; " + $i + "++) { if (" + $data + "[" + $vSchema + "[" + $i + "]] === undefined ";
            if ($ownProperties) {
              out += " || ! Object.prototype.hasOwnProperty.call(" + $data + ", " + $vSchema + "[" + $i + "]) ";
            }
            out += ") {  var err =   ";
            if (it.createErrors !== false) {
              out += " { keyword: 'required' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { missingProperty: '" + $missingProperty + "' } ";
              if (it.opts.messages !== false) {
                out += " , message: '";
                if (it.opts._errorDataPathProperty) {
                  out += "is a required property";
                } else {
                  out += "should have required property \\'" + $missingProperty + "\\'";
                }
                out += "' ";
              }
              if (it.opts.verbose) {
                out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
              }
              out += " } ";
            } else {
              out += " {} ";
            }
            out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; } } ";
            if ($isData) {
              out += "  }  ";
            }
          } else {
            var arr3 = $required;
            if (arr3) {
              var $propertyKey, i3 = -1, l3 = arr3.length - 1;
              while (i3 < l3) {
                $propertyKey = arr3[i3 += 1];
                var $prop = it.util.getProperty($propertyKey), $missingProperty = it.util.escapeQuotes($propertyKey), $useData = $data + $prop;
                if (it.opts._errorDataPathProperty) {
                  it.errorPath = it.util.getPath($currentErrorPath, $propertyKey, it.opts.jsonPointers);
                }
                out += " if ( " + $useData + " === undefined ";
                if ($ownProperties) {
                  out += " || ! Object.prototype.hasOwnProperty.call(" + $data + ", '" + it.util.escapeQuotes($propertyKey) + "') ";
                }
                out += ") {  var err =   ";
                if (it.createErrors !== false) {
                  out += " { keyword: 'required' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { missingProperty: '" + $missingProperty + "' } ";
                  if (it.opts.messages !== false) {
                    out += " , message: '";
                    if (it.opts._errorDataPathProperty) {
                      out += "is a required property";
                    } else {
                      out += "should have required property \\'" + $missingProperty + "\\'";
                    }
                    out += "' ";
                  }
                  if (it.opts.verbose) {
                    out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
                  }
                  out += " } ";
                } else {
                  out += " {} ";
                }
                out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; } ";
              }
            }
          }
        }
        it.errorPath = $currentErrorPath;
      } else if ($breakOnError) {
        out += " if (true) {";
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/uniqueItems.js
var require_uniqueItems = __commonJS({
  "node_modules/ajv/lib/dotjs/uniqueItems.js"(exports, module) {
    "use strict";
    module.exports = function generate_uniqueItems(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $isData = it.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it.util.getData($schema.$data, $dataLvl, it.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      if (($schema || $isData) && it.opts.uniqueItems !== false) {
        if ($isData) {
          out += " var " + $valid + "; if (" + $schemaValue + " === false || " + $schemaValue + " === undefined) " + $valid + " = true; else if (typeof " + $schemaValue + " != 'boolean') " + $valid + " = false; else { ";
        }
        out += " var i = " + $data + ".length , " + $valid + " = true , j; if (i > 1) { ";
        var $itemType = it.schema.items && it.schema.items.type, $typeIsArray = Array.isArray($itemType);
        if (!$itemType || $itemType == "object" || $itemType == "array" || $typeIsArray && ($itemType.indexOf("object") >= 0 || $itemType.indexOf("array") >= 0)) {
          out += " outer: for (;i--;) { for (j = i; j--;) { if (equal(" + $data + "[i], " + $data + "[j])) { " + $valid + " = false; break outer; } } } ";
        } else {
          out += " var itemIndices = {}, item; for (;i--;) { var item = " + $data + "[i]; ";
          var $method = "checkDataType" + ($typeIsArray ? "s" : "");
          out += " if (" + it.util[$method]($itemType, "item", it.opts.strictNumbers, true) + ") continue; ";
          if ($typeIsArray) {
            out += ` if (typeof item == 'string') item = '"' + item; `;
          }
          out += " if (typeof itemIndices[item] == 'number') { " + $valid + " = false; j = itemIndices[item]; break; } itemIndices[item] = i; } ";
        }
        out += " } ";
        if ($isData) {
          out += "  }  ";
        }
        out += " if (!" + $valid + ") {   ";
        var $$outStack = $$outStack || [];
        $$outStack.push(out);
        out = "";
        if (it.createErrors !== false) {
          out += " { keyword: 'uniqueItems' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { i: i, j: j } ";
          if (it.opts.messages !== false) {
            out += " , message: 'should NOT have duplicate items (items ## ' + j + ' and ' + i + ' are identical)' ";
          }
          if (it.opts.verbose) {
            out += " , schema:  ";
            if ($isData) {
              out += "validate.schema" + $schemaPath;
            } else {
              out += "" + $schema;
            }
            out += "         , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        var __err = out;
        out = $$outStack.pop();
        if (!it.compositeRule && $breakOnError) {
          if (it.async) {
            out += " throw new ValidationError([" + __err + "]); ";
          } else {
            out += " validate.errors = [" + __err + "]; return false; ";
          }
        } else {
          out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        }
        out += " } ";
        if ($breakOnError) {
          out += " else { ";
        }
      } else {
        if ($breakOnError) {
          out += " if (true) { ";
        }
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/dotjs/index.js
var require_dotjs = __commonJS({
  "node_modules/ajv/lib/dotjs/index.js"(exports, module) {
    "use strict";
    module.exports = {
      "$ref": require_ref(),
      allOf: require_allOf(),
      anyOf: require_anyOf(),
      "$comment": require_comment(),
      const: require_const(),
      contains: require_contains(),
      dependencies: require_dependencies(),
      "enum": require_enum(),
      format: require_format(),
      "if": require_if(),
      items: require_items(),
      maximum: require_limit(),
      minimum: require_limit(),
      maxItems: require_limitItems(),
      minItems: require_limitItems(),
      maxLength: require_limitLength(),
      minLength: require_limitLength(),
      maxProperties: require_limitProperties(),
      minProperties: require_limitProperties(),
      multipleOf: require_multipleOf(),
      not: require_not(),
      oneOf: require_oneOf(),
      pattern: require_pattern(),
      properties: require_properties(),
      propertyNames: require_propertyNames(),
      required: require_required(),
      uniqueItems: require_uniqueItems(),
      validate: require_validate()
    };
  }
});

// node_modules/ajv/lib/compile/rules.js
var require_rules = __commonJS({
  "node_modules/ajv/lib/compile/rules.js"(exports, module) {
    "use strict";
    var ruleModules = require_dotjs();
    var toHash = require_util().toHash;
    module.exports = function rules() {
      var RULES = [
        {
          type: "number",
          rules: [
            { "maximum": ["exclusiveMaximum"] },
            { "minimum": ["exclusiveMinimum"] },
            "multipleOf",
            "format"
          ]
        },
        {
          type: "string",
          rules: ["maxLength", "minLength", "pattern", "format"]
        },
        {
          type: "array",
          rules: ["maxItems", "minItems", "items", "contains", "uniqueItems"]
        },
        {
          type: "object",
          rules: [
            "maxProperties",
            "minProperties",
            "required",
            "dependencies",
            "propertyNames",
            { "properties": ["additionalProperties", "patternProperties"] }
          ]
        },
        { rules: ["$ref", "const", "enum", "not", "anyOf", "oneOf", "allOf", "if"] }
      ];
      var ALL = ["type", "$comment"];
      var KEYWORDS = [
        "$schema",
        "$id",
        "id",
        "$data",
        "$async",
        "title",
        "description",
        "default",
        "definitions",
        "examples",
        "readOnly",
        "writeOnly",
        "contentMediaType",
        "contentEncoding",
        "additionalItems",
        "then",
        "else"
      ];
      var TYPES = ["number", "integer", "string", "array", "object", "boolean", "null"];
      RULES.all = toHash(ALL);
      RULES.types = toHash(TYPES);
      RULES.forEach(function(group) {
        group.rules = group.rules.map(function(keyword) {
          var implKeywords;
          if (typeof keyword == "object") {
            var key = Object.keys(keyword)[0];
            implKeywords = keyword[key];
            keyword = key;
            implKeywords.forEach(function(k) {
              ALL.push(k);
              RULES.all[k] = true;
            });
          }
          ALL.push(keyword);
          var rule = RULES.all[keyword] = {
            keyword,
            code: ruleModules[keyword],
            implements: implKeywords
          };
          return rule;
        });
        RULES.all.$comment = {
          keyword: "$comment",
          code: ruleModules.$comment
        };
        if (group.type) RULES.types[group.type] = group;
      });
      RULES.keywords = toHash(ALL.concat(KEYWORDS));
      RULES.custom = {};
      return RULES;
    };
  }
});

// node_modules/ajv/lib/data.js
var require_data = __commonJS({
  "node_modules/ajv/lib/data.js"(exports, module) {
    "use strict";
    var KEYWORDS = [
      "multipleOf",
      "maximum",
      "exclusiveMaximum",
      "minimum",
      "exclusiveMinimum",
      "maxLength",
      "minLength",
      "pattern",
      "additionalItems",
      "maxItems",
      "minItems",
      "uniqueItems",
      "maxProperties",
      "minProperties",
      "required",
      "additionalProperties",
      "enum",
      "format",
      "const"
    ];
    module.exports = function(metaSchema, keywordsJsonPointers) {
      for (var i = 0; i < keywordsJsonPointers.length; i++) {
        metaSchema = JSON.parse(JSON.stringify(metaSchema));
        var segments = keywordsJsonPointers[i].split("/");
        var keywords = metaSchema;
        var j;
        for (j = 1; j < segments.length; j++)
          keywords = keywords[segments[j]];
        for (j = 0; j < KEYWORDS.length; j++) {
          var key = KEYWORDS[j];
          var schema = keywords[key];
          if (schema) {
            keywords[key] = {
              anyOf: [
                schema,
                { $ref: "https://raw.githubusercontent.com/ajv-validator/ajv/master/lib/refs/data.json#" }
              ]
            };
          }
        }
      }
      return metaSchema;
    };
  }
});

// node_modules/ajv/lib/compile/async.js
var require_async = __commonJS({
  "node_modules/ajv/lib/compile/async.js"(exports, module) {
    "use strict";
    var MissingRefError = require_error_classes().MissingRef;
    module.exports = compileAsync;
    function compileAsync(schema, meta, callback) {
      var self = this;
      if (typeof this._opts.loadSchema != "function")
        throw new Error("options.loadSchema should be a function");
      if (typeof meta == "function") {
        callback = meta;
        meta = void 0;
      }
      var p = loadMetaSchemaOf(schema).then(function() {
        var schemaObj = self._addSchema(schema, void 0, meta);
        return schemaObj.validate || _compileAsync(schemaObj);
      });
      if (callback) {
        p.then(
          function(v) {
            callback(null, v);
          },
          callback
        );
      }
      return p;
      function loadMetaSchemaOf(sch) {
        var $schema = sch.$schema;
        return $schema && !self.getSchema($schema) ? compileAsync.call(self, { $ref: $schema }, true) : Promise.resolve();
      }
      function _compileAsync(schemaObj) {
        try {
          return self._compile(schemaObj);
        } catch (e2) {
          if (e2 instanceof MissingRefError) return loadMissingSchema(e2);
          throw e2;
        }
        function loadMissingSchema(e2) {
          var ref = e2.missingSchema;
          if (added(ref)) throw new Error("Schema " + ref + " is loaded but " + e2.missingRef + " cannot be resolved");
          var schemaPromise = self._loadingSchemas[ref];
          if (!schemaPromise) {
            schemaPromise = self._loadingSchemas[ref] = self._opts.loadSchema(ref);
            schemaPromise.then(removePromise, removePromise);
          }
          return schemaPromise.then(function(sch) {
            if (!added(ref)) {
              return loadMetaSchemaOf(sch).then(function() {
                if (!added(ref)) self.addSchema(sch, ref, void 0, meta);
              });
            }
          }).then(function() {
            return _compileAsync(schemaObj);
          });
          function removePromise() {
            delete self._loadingSchemas[ref];
          }
          function added(ref2) {
            return self._refs[ref2] || self._schemas[ref2];
          }
        }
      }
    }
  }
});

// node_modules/ajv/lib/dotjs/custom.js
var require_custom = __commonJS({
  "node_modules/ajv/lib/dotjs/custom.js"(exports, module) {
    "use strict";
    module.exports = function generate_custom(it, $keyword, $ruleType) {
      var out = " ";
      var $lvl = it.level;
      var $dataLvl = it.dataLevel;
      var $schema = it.schema[$keyword];
      var $schemaPath = it.schemaPath + it.util.getProperty($keyword);
      var $errSchemaPath = it.errSchemaPath + "/" + $keyword;
      var $breakOnError = !it.opts.allErrors;
      var $errorKeyword;
      var $data = "data" + ($dataLvl || "");
      var $valid = "valid" + $lvl;
      var $errs = "errs__" + $lvl;
      var $isData = it.opts.$data && $schema && $schema.$data, $schemaValue;
      if ($isData) {
        out += " var schema" + $lvl + " = " + it.util.getData($schema.$data, $dataLvl, it.dataPathArr) + "; ";
        $schemaValue = "schema" + $lvl;
      } else {
        $schemaValue = $schema;
      }
      var $rule = this, $definition = "definition" + $lvl, $rDef = $rule.definition, $closingBraces = "";
      var $compile, $inline, $macro, $ruleValidate, $validateCode;
      if ($isData && $rDef.$data) {
        $validateCode = "keywordValidate" + $lvl;
        var $validateSchema = $rDef.validateSchema;
        out += " var " + $definition + " = RULES.custom['" + $keyword + "'].definition; var " + $validateCode + " = " + $definition + ".validate;";
      } else {
        $ruleValidate = it.useCustomRule($rule, $schema, it.schema, it);
        if (!$ruleValidate) return;
        $schemaValue = "validate.schema" + $schemaPath;
        $validateCode = $ruleValidate.code;
        $compile = $rDef.compile;
        $inline = $rDef.inline;
        $macro = $rDef.macro;
      }
      var $ruleErrs = $validateCode + ".errors", $i = "i" + $lvl, $ruleErr = "ruleErr" + $lvl, $asyncKeyword = $rDef.async;
      if ($asyncKeyword && !it.async) throw new Error("async keyword in sync schema");
      if (!($inline || $macro)) {
        out += "" + $ruleErrs + " = null;";
      }
      out += "var " + $errs + " = errors;var " + $valid + ";";
      if ($isData && $rDef.$data) {
        $closingBraces += "}";
        out += " if (" + $schemaValue + " === undefined) { " + $valid + " = true; } else { ";
        if ($validateSchema) {
          $closingBraces += "}";
          out += " " + $valid + " = " + $definition + ".validateSchema(" + $schemaValue + "); if (" + $valid + ") { ";
        }
      }
      if ($inline) {
        if ($rDef.statements) {
          out += " " + $ruleValidate.validate + " ";
        } else {
          out += " " + $valid + " = " + $ruleValidate.validate + "; ";
        }
      } else if ($macro) {
        var $it = it.util.copy(it);
        var $closingBraces = "";
        $it.level++;
        var $nextValid = "valid" + $it.level;
        $it.schema = $ruleValidate.validate;
        $it.schemaPath = "";
        var $wasComposite = it.compositeRule;
        it.compositeRule = $it.compositeRule = true;
        var $code = it.validate($it).replace(/validate\.schema/g, $validateCode);
        it.compositeRule = $it.compositeRule = $wasComposite;
        out += " " + $code;
      } else {
        var $$outStack = $$outStack || [];
        $$outStack.push(out);
        out = "";
        out += "  " + $validateCode + ".call( ";
        if (it.opts.passContext) {
          out += "this";
        } else {
          out += "self";
        }
        if ($compile || $rDef.schema === false) {
          out += " , " + $data + " ";
        } else {
          out += " , " + $schemaValue + " , " + $data + " , validate.schema" + it.schemaPath + " ";
        }
        out += " , (dataPath || '')";
        if (it.errorPath != '""') {
          out += " + " + it.errorPath;
        }
        var $parentData = $dataLvl ? "data" + ($dataLvl - 1 || "") : "parentData", $parentDataProperty = $dataLvl ? it.dataPathArr[$dataLvl] : "parentDataProperty";
        out += " , " + $parentData + " , " + $parentDataProperty + " , rootData )  ";
        var def_callRuleValidate = out;
        out = $$outStack.pop();
        if ($rDef.errors === false) {
          out += " " + $valid + " = ";
          if ($asyncKeyword) {
            out += "await ";
          }
          out += "" + def_callRuleValidate + "; ";
        } else {
          if ($asyncKeyword) {
            $ruleErrs = "customErrors" + $lvl;
            out += " var " + $ruleErrs + " = null; try { " + $valid + " = await " + def_callRuleValidate + "; } catch (e) { " + $valid + " = false; if (e instanceof ValidationError) " + $ruleErrs + " = e.errors; else throw e; } ";
          } else {
            out += " " + $ruleErrs + " = null; " + $valid + " = " + def_callRuleValidate + "; ";
          }
        }
      }
      if ($rDef.modifying) {
        out += " if (" + $parentData + ") " + $data + " = " + $parentData + "[" + $parentDataProperty + "];";
      }
      out += "" + $closingBraces;
      if ($rDef.valid) {
        if ($breakOnError) {
          out += " if (true) { ";
        }
      } else {
        out += " if ( ";
        if ($rDef.valid === void 0) {
          out += " !";
          if ($macro) {
            out += "" + $nextValid;
          } else {
            out += "" + $valid;
          }
        } else {
          out += " " + !$rDef.valid + " ";
        }
        out += ") { ";
        $errorKeyword = $rule.keyword;
        var $$outStack = $$outStack || [];
        $$outStack.push(out);
        out = "";
        var $$outStack = $$outStack || [];
        $$outStack.push(out);
        out = "";
        if (it.createErrors !== false) {
          out += " { keyword: '" + ($errorKeyword || "custom") + "' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { keyword: '" + $rule.keyword + "' } ";
          if (it.opts.messages !== false) {
            out += ` , message: 'should pass "` + $rule.keyword + `" keyword validation' `;
          }
          if (it.opts.verbose) {
            out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
          }
          out += " } ";
        } else {
          out += " {} ";
        }
        var __err = out;
        out = $$outStack.pop();
        if (!it.compositeRule && $breakOnError) {
          if (it.async) {
            out += " throw new ValidationError([" + __err + "]); ";
          } else {
            out += " validate.errors = [" + __err + "]; return false; ";
          }
        } else {
          out += " var err = " + __err + ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
        }
        var def_customError = out;
        out = $$outStack.pop();
        if ($inline) {
          if ($rDef.errors) {
            if ($rDef.errors != "full") {
              out += "  for (var " + $i + "=" + $errs + "; " + $i + "<errors; " + $i + "++) { var " + $ruleErr + " = vErrors[" + $i + "]; if (" + $ruleErr + ".dataPath === undefined) " + $ruleErr + ".dataPath = (dataPath || '') + " + it.errorPath + "; if (" + $ruleErr + ".schemaPath === undefined) { " + $ruleErr + '.schemaPath = "' + $errSchemaPath + '"; } ';
              if (it.opts.verbose) {
                out += " " + $ruleErr + ".schema = " + $schemaValue + "; " + $ruleErr + ".data = " + $data + "; ";
              }
              out += " } ";
            }
          } else {
            if ($rDef.errors === false) {
              out += " " + def_customError + " ";
            } else {
              out += " if (" + $errs + " == errors) { " + def_customError + " } else {  for (var " + $i + "=" + $errs + "; " + $i + "<errors; " + $i + "++) { var " + $ruleErr + " = vErrors[" + $i + "]; if (" + $ruleErr + ".dataPath === undefined) " + $ruleErr + ".dataPath = (dataPath || '') + " + it.errorPath + "; if (" + $ruleErr + ".schemaPath === undefined) { " + $ruleErr + '.schemaPath = "' + $errSchemaPath + '"; } ';
              if (it.opts.verbose) {
                out += " " + $ruleErr + ".schema = " + $schemaValue + "; " + $ruleErr + ".data = " + $data + "; ";
              }
              out += " } } ";
            }
          }
        } else if ($macro) {
          out += "   var err =   ";
          if (it.createErrors !== false) {
            out += " { keyword: '" + ($errorKeyword || "custom") + "' , dataPath: (dataPath || '') + " + it.errorPath + " , schemaPath: " + it.util.toQuotedString($errSchemaPath) + " , params: { keyword: '" + $rule.keyword + "' } ";
            if (it.opts.messages !== false) {
              out += ` , message: 'should pass "` + $rule.keyword + `" keyword validation' `;
            }
            if (it.opts.verbose) {
              out += " , schema: validate.schema" + $schemaPath + " , parentSchema: validate.schema" + it.schemaPath + " , data: " + $data + " ";
            }
            out += " } ";
          } else {
            out += " {} ";
          }
          out += ";  if (vErrors === null) vErrors = [err]; else vErrors.push(err); errors++; ";
          if (!it.compositeRule && $breakOnError) {
            if (it.async) {
              out += " throw new ValidationError(vErrors); ";
            } else {
              out += " validate.errors = vErrors; return false; ";
            }
          }
        } else {
          if ($rDef.errors === false) {
            out += " " + def_customError + " ";
          } else {
            out += " if (Array.isArray(" + $ruleErrs + ")) { if (vErrors === null) vErrors = " + $ruleErrs + "; else vErrors = vErrors.concat(" + $ruleErrs + "); errors = vErrors.length;  for (var " + $i + "=" + $errs + "; " + $i + "<errors; " + $i + "++) { var " + $ruleErr + " = vErrors[" + $i + "]; if (" + $ruleErr + ".dataPath === undefined) " + $ruleErr + ".dataPath = (dataPath || '') + " + it.errorPath + ";  " + $ruleErr + '.schemaPath = "' + $errSchemaPath + '";  ';
            if (it.opts.verbose) {
              out += " " + $ruleErr + ".schema = " + $schemaValue + "; " + $ruleErr + ".data = " + $data + "; ";
            }
            out += " } } else { " + def_customError + " } ";
          }
        }
        out += " } ";
        if ($breakOnError) {
          out += " else { ";
        }
      }
      return out;
    };
  }
});

// node_modules/ajv/lib/refs/json-schema-draft-07.json
var require_json_schema_draft_07 = __commonJS({
  "node_modules/ajv/lib/refs/json-schema-draft-07.json"(exports, module) {
    module.exports = {
      $schema: "http://json-schema.org/draft-07/schema#",
      $id: "http://json-schema.org/draft-07/schema#",
      title: "Core schema meta-schema",
      definitions: {
        schemaArray: {
          type: "array",
          minItems: 1,
          items: { $ref: "#" }
        },
        nonNegativeInteger: {
          type: "integer",
          minimum: 0
        },
        nonNegativeIntegerDefault0: {
          allOf: [
            { $ref: "#/definitions/nonNegativeInteger" },
            { default: 0 }
          ]
        },
        simpleTypes: {
          enum: [
            "array",
            "boolean",
            "integer",
            "null",
            "number",
            "object",
            "string"
          ]
        },
        stringArray: {
          type: "array",
          items: { type: "string" },
          uniqueItems: true,
          default: []
        }
      },
      type: ["object", "boolean"],
      properties: {
        $id: {
          type: "string",
          format: "uri-reference"
        },
        $schema: {
          type: "string",
          format: "uri"
        },
        $ref: {
          type: "string",
          format: "uri-reference"
        },
        $comment: {
          type: "string"
        },
        title: {
          type: "string"
        },
        description: {
          type: "string"
        },
        default: true,
        readOnly: {
          type: "boolean",
          default: false
        },
        examples: {
          type: "array",
          items: true
        },
        multipleOf: {
          type: "number",
          exclusiveMinimum: 0
        },
        maximum: {
          type: "number"
        },
        exclusiveMaximum: {
          type: "number"
        },
        minimum: {
          type: "number"
        },
        exclusiveMinimum: {
          type: "number"
        },
        maxLength: { $ref: "#/definitions/nonNegativeInteger" },
        minLength: { $ref: "#/definitions/nonNegativeIntegerDefault0" },
        pattern: {
          type: "string",
          format: "regex"
        },
        additionalItems: { $ref: "#" },
        items: {
          anyOf: [
            { $ref: "#" },
            { $ref: "#/definitions/schemaArray" }
          ],
          default: true
        },
        maxItems: { $ref: "#/definitions/nonNegativeInteger" },
        minItems: { $ref: "#/definitions/nonNegativeIntegerDefault0" },
        uniqueItems: {
          type: "boolean",
          default: false
        },
        contains: { $ref: "#" },
        maxProperties: { $ref: "#/definitions/nonNegativeInteger" },
        minProperties: { $ref: "#/definitions/nonNegativeIntegerDefault0" },
        required: { $ref: "#/definitions/stringArray" },
        additionalProperties: { $ref: "#" },
        definitions: {
          type: "object",
          additionalProperties: { $ref: "#" },
          default: {}
        },
        properties: {
          type: "object",
          additionalProperties: { $ref: "#" },
          default: {}
        },
        patternProperties: {
          type: "object",
          additionalProperties: { $ref: "#" },
          propertyNames: { format: "regex" },
          default: {}
        },
        dependencies: {
          type: "object",
          additionalProperties: {
            anyOf: [
              { $ref: "#" },
              { $ref: "#/definitions/stringArray" }
            ]
          }
        },
        propertyNames: { $ref: "#" },
        const: true,
        enum: {
          type: "array",
          items: true,
          minItems: 1,
          uniqueItems: true
        },
        type: {
          anyOf: [
            { $ref: "#/definitions/simpleTypes" },
            {
              type: "array",
              items: { $ref: "#/definitions/simpleTypes" },
              minItems: 1,
              uniqueItems: true
            }
          ]
        },
        format: { type: "string" },
        contentMediaType: { type: "string" },
        contentEncoding: { type: "string" },
        if: { $ref: "#" },
        then: { $ref: "#" },
        else: { $ref: "#" },
        allOf: { $ref: "#/definitions/schemaArray" },
        anyOf: { $ref: "#/definitions/schemaArray" },
        oneOf: { $ref: "#/definitions/schemaArray" },
        not: { $ref: "#" }
      },
      default: true
    };
  }
});

// node_modules/ajv/lib/definition_schema.js
var require_definition_schema = __commonJS({
  "node_modules/ajv/lib/definition_schema.js"(exports, module) {
    "use strict";
    var metaSchema = require_json_schema_draft_07();
    module.exports = {
      $id: "https://github.com/ajv-validator/ajv/blob/master/lib/definition_schema.js",
      definitions: {
        simpleTypes: metaSchema.definitions.simpleTypes
      },
      type: "object",
      dependencies: {
        schema: ["validate"],
        $data: ["validate"],
        statements: ["inline"],
        valid: { not: { required: ["macro"] } }
      },
      properties: {
        type: metaSchema.properties.type,
        schema: { type: "boolean" },
        statements: { type: "boolean" },
        dependencies: {
          type: "array",
          items: { type: "string" }
        },
        metaSchema: { type: "object" },
        modifying: { type: "boolean" },
        valid: { type: "boolean" },
        $data: { type: "boolean" },
        async: { type: "boolean" },
        errors: {
          anyOf: [
            { type: "boolean" },
            { const: "full" }
          ]
        }
      }
    };
  }
});

// node_modules/ajv/lib/keyword.js
var require_keyword = __commonJS({
  "node_modules/ajv/lib/keyword.js"(exports, module) {
    "use strict";
    var IDENTIFIER = /^[a-z_$][a-z0-9_$-]*$/i;
    var customRuleCode = require_custom();
    var definitionSchema = require_definition_schema();
    module.exports = {
      add: addKeyword,
      get: getKeyword,
      remove: removeKeyword,
      validate: validateKeyword
    };
    function addKeyword(keyword, definition) {
      var RULES = this.RULES;
      if (RULES.keywords[keyword])
        throw new Error("Keyword " + keyword + " is already defined");
      if (!IDENTIFIER.test(keyword))
        throw new Error("Keyword " + keyword + " is not a valid identifier");
      if (definition) {
        this.validateKeyword(definition, true);
        var dataType = definition.type;
        if (Array.isArray(dataType)) {
          for (var i = 0; i < dataType.length; i++)
            _addRule(keyword, dataType[i], definition);
        } else {
          _addRule(keyword, dataType, definition);
        }
        var metaSchema = definition.metaSchema;
        if (metaSchema) {
          if (definition.$data && this._opts.$data) {
            metaSchema = {
              anyOf: [
                metaSchema,
                { "$ref": "https://raw.githubusercontent.com/ajv-validator/ajv/master/lib/refs/data.json#" }
              ]
            };
          }
          definition.validateSchema = this.compile(metaSchema, true);
        }
      }
      RULES.keywords[keyword] = RULES.all[keyword] = true;
      function _addRule(keyword2, dataType2, definition2) {
        var ruleGroup;
        for (var i2 = 0; i2 < RULES.length; i2++) {
          var rg = RULES[i2];
          if (rg.type == dataType2) {
            ruleGroup = rg;
            break;
          }
        }
        if (!ruleGroup) {
          ruleGroup = { type: dataType2, rules: [] };
          RULES.push(ruleGroup);
        }
        var rule = {
          keyword: keyword2,
          definition: definition2,
          custom: true,
          code: customRuleCode,
          implements: definition2.implements
        };
        ruleGroup.rules.push(rule);
        RULES.custom[keyword2] = rule;
      }
      return this;
    }
    function getKeyword(keyword) {
      var rule = this.RULES.custom[keyword];
      return rule ? rule.definition : this.RULES.keywords[keyword] || false;
    }
    function removeKeyword(keyword) {
      var RULES = this.RULES;
      delete RULES.keywords[keyword];
      delete RULES.all[keyword];
      delete RULES.custom[keyword];
      for (var i = 0; i < RULES.length; i++) {
        var rules = RULES[i].rules;
        for (var j = 0; j < rules.length; j++) {
          if (rules[j].keyword == keyword) {
            rules.splice(j, 1);
            break;
          }
        }
      }
      return this;
    }
    function validateKeyword(definition, throwError) {
      validateKeyword.errors = null;
      var v = this._validateKeyword = this._validateKeyword || this.compile(definitionSchema, true);
      if (v(definition)) return true;
      validateKeyword.errors = v.errors;
      if (throwError)
        throw new Error("custom keyword definition is invalid: " + this.errorsText(v.errors));
      else
        return false;
    }
  }
});

// node_modules/ajv/lib/refs/data.json
var require_data2 = __commonJS({
  "node_modules/ajv/lib/refs/data.json"(exports, module) {
    module.exports = {
      $schema: "http://json-schema.org/draft-07/schema#",
      $id: "https://raw.githubusercontent.com/ajv-validator/ajv/master/lib/refs/data.json#",
      description: "Meta-schema for $data reference (JSON Schema extension proposal)",
      type: "object",
      required: ["$data"],
      properties: {
        $data: {
          type: "string",
          anyOf: [
            { format: "relative-json-pointer" },
            { format: "json-pointer" }
          ]
        }
      },
      additionalProperties: false
    };
  }
});

// node_modules/ajv/lib/ajv.js
var require_ajv = __commonJS({
  "node_modules/ajv/lib/ajv.js"(exports, module) {
    "use strict";
    var compileSchema = require_compile();
    var resolve2 = require_resolve();
    var Cache = require_cache();
    var SchemaObject = require_schema_obj();
    var stableStringify = require_fast_json_stable_stringify();
    var formats = require_formats();
    var rules = require_rules();
    var $dataMetaSchema = require_data();
    var util2 = require_util();
    module.exports = Ajv2;
    Ajv2.prototype.validate = validate;
    Ajv2.prototype.compile = compile;
    Ajv2.prototype.addSchema = addSchema;
    Ajv2.prototype.addMetaSchema = addMetaSchema;
    Ajv2.prototype.validateSchema = validateSchema;
    Ajv2.prototype.getSchema = getSchema;
    Ajv2.prototype.removeSchema = removeSchema;
    Ajv2.prototype.addFormat = addFormat2;
    Ajv2.prototype.errorsText = errorsText;
    Ajv2.prototype._addSchema = _addSchema;
    Ajv2.prototype._compile = _compile;
    Ajv2.prototype.compileAsync = require_async();
    var customKeyword = require_keyword();
    Ajv2.prototype.addKeyword = customKeyword.add;
    Ajv2.prototype.getKeyword = customKeyword.get;
    Ajv2.prototype.removeKeyword = customKeyword.remove;
    Ajv2.prototype.validateKeyword = customKeyword.validate;
    var errorClasses = require_error_classes();
    Ajv2.ValidationError = errorClasses.Validation;
    Ajv2.MissingRefError = errorClasses.MissingRef;
    Ajv2.$dataMetaSchema = $dataMetaSchema;
    var META_SCHEMA_ID = "http://json-schema.org/draft-07/schema";
    var META_IGNORE_OPTIONS = ["removeAdditional", "useDefaults", "coerceTypes", "strictDefaults"];
    var META_SUPPORT_DATA = ["/properties"];
    function Ajv2(opts) {
      if (!(this instanceof Ajv2)) return new Ajv2(opts);
      opts = this._opts = util2.copy(opts) || {};
      setLogger(this);
      this._schemas = {};
      this._refs = {};
      this._fragments = {};
      this._formats = formats(opts.format);
      this._cache = opts.cache || new Cache();
      this._loadingSchemas = {};
      this._compilations = [];
      this.RULES = rules();
      this._getId = chooseGetId(opts);
      opts.loopRequired = opts.loopRequired || Infinity;
      if (opts.errorDataPath == "property") opts._errorDataPathProperty = true;
      if (opts.serialize === void 0) opts.serialize = stableStringify;
      this._metaOpts = getMetaSchemaOptions(this);
      if (opts.formats) addInitialFormats(this);
      if (opts.keywords) addInitialKeywords(this);
      addDefaultMetaSchema(this);
      if (typeof opts.meta == "object") this.addMetaSchema(opts.meta);
      if (opts.nullable) this.addKeyword("nullable", { metaSchema: { type: "boolean" } });
      addInitialSchemas(this);
    }
    function validate(schemaKeyRef, data) {
      var v;
      if (typeof schemaKeyRef == "string") {
        v = this.getSchema(schemaKeyRef);
        if (!v) throw new Error('no schema with key or ref "' + schemaKeyRef + '"');
      } else {
        var schemaObj = this._addSchema(schemaKeyRef);
        v = schemaObj.validate || this._compile(schemaObj);
      }
      var valid = v(data);
      if (v.$async !== true) this.errors = v.errors;
      return valid;
    }
    function compile(schema, _meta) {
      var schemaObj = this._addSchema(schema, void 0, _meta);
      return schemaObj.validate || this._compile(schemaObj);
    }
    function addSchema(schema, key, _skipValidation, _meta) {
      if (Array.isArray(schema)) {
        for (var i = 0; i < schema.length; i++) this.addSchema(schema[i], void 0, _skipValidation, _meta);
        return this;
      }
      var id = this._getId(schema);
      if (id !== void 0 && typeof id != "string")
        throw new Error("schema id must be string");
      key = resolve2.normalizeId(key || id);
      checkUnique(this, key);
      this._schemas[key] = this._addSchema(schema, _skipValidation, _meta, true);
      return this;
    }
    function addMetaSchema(schema, key, skipValidation) {
      this.addSchema(schema, key, skipValidation, true);
      return this;
    }
    function validateSchema(schema, throwOrLogError) {
      var $schema = schema.$schema;
      if ($schema !== void 0 && typeof $schema != "string")
        throw new Error("$schema must be a string");
      $schema = $schema || this._opts.defaultMeta || defaultMeta(this);
      if (!$schema) {
        this.logger.warn("meta-schema not available");
        this.errors = null;
        return true;
      }
      var valid = this.validate($schema, schema);
      if (!valid && throwOrLogError) {
        var message = "schema is invalid: " + this.errorsText();
        if (this._opts.validateSchema == "log") this.logger.error(message);
        else throw new Error(message);
      }
      return valid;
    }
    function defaultMeta(self) {
      var meta = self._opts.meta;
      self._opts.defaultMeta = typeof meta == "object" ? self._getId(meta) || meta : self.getSchema(META_SCHEMA_ID) ? META_SCHEMA_ID : void 0;
      return self._opts.defaultMeta;
    }
    function getSchema(keyRef) {
      var schemaObj = _getSchemaObj(this, keyRef);
      switch (typeof schemaObj) {
        case "object":
          return schemaObj.validate || this._compile(schemaObj);
        case "string":
          return this.getSchema(schemaObj);
        case "undefined":
          return _getSchemaFragment(this, keyRef);
      }
    }
    function _getSchemaFragment(self, ref) {
      var res = resolve2.schema.call(self, { schema: {} }, ref);
      if (res) {
        var schema = res.schema, root = res.root, baseId = res.baseId;
        var v = compileSchema.call(self, schema, root, void 0, baseId);
        self._fragments[ref] = new SchemaObject({
          ref,
          fragment: true,
          schema,
          root,
          baseId,
          validate: v
        });
        return v;
      }
    }
    function _getSchemaObj(self, keyRef) {
      keyRef = resolve2.normalizeId(keyRef);
      return self._schemas[keyRef] || self._refs[keyRef] || self._fragments[keyRef];
    }
    function removeSchema(schemaKeyRef) {
      if (schemaKeyRef instanceof RegExp) {
        _removeAllSchemas(this, this._schemas, schemaKeyRef);
        _removeAllSchemas(this, this._refs, schemaKeyRef);
        return this;
      }
      switch (typeof schemaKeyRef) {
        case "undefined":
          _removeAllSchemas(this, this._schemas);
          _removeAllSchemas(this, this._refs);
          this._cache.clear();
          return this;
        case "string":
          var schemaObj = _getSchemaObj(this, schemaKeyRef);
          if (schemaObj) this._cache.del(schemaObj.cacheKey);
          delete this._schemas[schemaKeyRef];
          delete this._refs[schemaKeyRef];
          return this;
        case "object":
          var serialize = this._opts.serialize;
          var cacheKey = serialize ? serialize(schemaKeyRef) : schemaKeyRef;
          this._cache.del(cacheKey);
          var id = this._getId(schemaKeyRef);
          if (id) {
            id = resolve2.normalizeId(id);
            delete this._schemas[id];
            delete this._refs[id];
          }
      }
      return this;
    }
    function _removeAllSchemas(self, schemas, regex) {
      for (var keyRef in schemas) {
        var schemaObj = schemas[keyRef];
        if (!schemaObj.meta && (!regex || regex.test(keyRef))) {
          self._cache.del(schemaObj.cacheKey);
          delete schemas[keyRef];
        }
      }
    }
    function _addSchema(schema, skipValidation, meta, shouldAddSchema) {
      if (typeof schema != "object" && typeof schema != "boolean")
        throw new Error("schema should be object or boolean");
      var serialize = this._opts.serialize;
      var cacheKey = serialize ? serialize(schema) : schema;
      var cached = this._cache.get(cacheKey);
      if (cached) return cached;
      shouldAddSchema = shouldAddSchema || this._opts.addUsedSchema !== false;
      var id = resolve2.normalizeId(this._getId(schema));
      if (id && shouldAddSchema) checkUnique(this, id);
      var willValidate = this._opts.validateSchema !== false && !skipValidation;
      var recursiveMeta;
      if (willValidate && !(recursiveMeta = id && id == resolve2.normalizeId(schema.$schema)))
        this.validateSchema(schema, true);
      var localRefs = resolve2.ids.call(this, schema);
      var schemaObj = new SchemaObject({
        id,
        schema,
        localRefs,
        cacheKey,
        meta
      });
      if (id[0] != "#" && shouldAddSchema) this._refs[id] = schemaObj;
      this._cache.put(cacheKey, schemaObj);
      if (willValidate && recursiveMeta) this.validateSchema(schema, true);
      return schemaObj;
    }
    function _compile(schemaObj, root) {
      if (schemaObj.compiling) {
        schemaObj.validate = callValidate;
        callValidate.schema = schemaObj.schema;
        callValidate.errors = null;
        callValidate.root = root ? root : callValidate;
        if (schemaObj.schema.$async === true)
          callValidate.$async = true;
        return callValidate;
      }
      schemaObj.compiling = true;
      var currentOpts;
      if (schemaObj.meta) {
        currentOpts = this._opts;
        this._opts = this._metaOpts;
      }
      var v;
      try {
        v = compileSchema.call(this, schemaObj.schema, root, schemaObj.localRefs);
      } catch (e2) {
        delete schemaObj.validate;
        throw e2;
      } finally {
        schemaObj.compiling = false;
        if (schemaObj.meta) this._opts = currentOpts;
      }
      schemaObj.validate = v;
      schemaObj.refs = v.refs;
      schemaObj.refVal = v.refVal;
      schemaObj.root = v.root;
      return v;
      function callValidate() {
        var _validate = schemaObj.validate;
        var result = _validate.apply(this, arguments);
        callValidate.errors = _validate.errors;
        return result;
      }
    }
    function chooseGetId(opts) {
      switch (opts.schemaId) {
        case "auto":
          return _get$IdOrId;
        case "id":
          return _getId;
        default:
          return _get$Id;
      }
    }
    function _getId(schema) {
      if (schema.$id) this.logger.warn("schema $id ignored", schema.$id);
      return schema.id;
    }
    function _get$Id(schema) {
      if (schema.id) this.logger.warn("schema id ignored", schema.id);
      return schema.$id;
    }
    function _get$IdOrId(schema) {
      if (schema.$id && schema.id && schema.$id != schema.id)
        throw new Error("schema $id is different from id");
      return schema.$id || schema.id;
    }
    function errorsText(errors, options) {
      errors = errors || this.errors;
      if (!errors) return "No errors";
      options = options || {};
      var separator = options.separator === void 0 ? ", " : options.separator;
      var dataVar = options.dataVar === void 0 ? "data" : options.dataVar;
      var text = "";
      for (var i = 0; i < errors.length; i++) {
        var e2 = errors[i];
        if (e2) text += dataVar + e2.dataPath + " " + e2.message + separator;
      }
      return text.slice(0, -separator.length);
    }
    function addFormat2(name, format) {
      if (typeof format == "string") format = new RegExp(format);
      this._formats[name] = format;
      return this;
    }
    function addDefaultMetaSchema(self) {
      var $dataSchema;
      if (self._opts.$data) {
        $dataSchema = require_data2();
        self.addMetaSchema($dataSchema, $dataSchema.$id, true);
      }
      if (self._opts.meta === false) return;
      var metaSchema = require_json_schema_draft_07();
      if (self._opts.$data) metaSchema = $dataMetaSchema(metaSchema, META_SUPPORT_DATA);
      self.addMetaSchema(metaSchema, META_SCHEMA_ID, true);
      self._refs["http://json-schema.org/schema"] = META_SCHEMA_ID;
    }
    function addInitialSchemas(self) {
      var optsSchemas = self._opts.schemas;
      if (!optsSchemas) return;
      if (Array.isArray(optsSchemas)) self.addSchema(optsSchemas);
      else for (var key in optsSchemas) self.addSchema(optsSchemas[key], key);
    }
    function addInitialFormats(self) {
      for (var name in self._opts.formats) {
        var format = self._opts.formats[name];
        self.addFormat(name, format);
      }
    }
    function addInitialKeywords(self) {
      for (var name in self._opts.keywords) {
        var keyword = self._opts.keywords[name];
        self.addKeyword(name, keyword);
      }
    }
    function checkUnique(self, id) {
      if (self._schemas[id] || self._refs[id])
        throw new Error('schema with key or id "' + id + '" already exists');
    }
    function getMetaSchemaOptions(self) {
      var metaOpts = util2.copy(self._opts);
      for (var i = 0; i < META_IGNORE_OPTIONS.length; i++)
        delete metaOpts[META_IGNORE_OPTIONS[i]];
      return metaOpts;
    }
    function setLogger(self) {
      var logger = self._opts.logger;
      if (logger === false) {
        self.logger = { log: noop, warn: noop, error: noop };
      } else {
        if (logger === void 0) logger = console;
        if (!(typeof logger == "object" && logger.log && logger.warn && logger.error))
          throw new Error("logger must implement log, warn and error methods");
        self.logger = logger;
      }
    }
    function noop() {
    }
  }
});

// node_modules/qrcode-generator/qrcode.js
var require_qrcode = __commonJS({
  "node_modules/qrcode-generator/qrcode.js"(exports, module) {
    var qrcode2 = function() {
      var qrcode3 = function(typeNumber, errorCorrectionLevel) {
        var PAD0 = 236;
        var PAD1 = 17;
        var _typeNumber = typeNumber;
        var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
        var _modules = null;
        var _moduleCount = 0;
        var _dataCache = null;
        var _dataList = [];
        var _this = {};
        var makeImpl = function(test, maskPattern) {
          _moduleCount = _typeNumber * 4 + 17;
          _modules = function(moduleCount) {
            var modules = new Array(moduleCount);
            for (var row = 0; row < moduleCount; row += 1) {
              modules[row] = new Array(moduleCount);
              for (var col = 0; col < moduleCount; col += 1) {
                modules[row][col] = null;
              }
            }
            return modules;
          }(_moduleCount);
          setupPositionProbePattern(0, 0);
          setupPositionProbePattern(_moduleCount - 7, 0);
          setupPositionProbePattern(0, _moduleCount - 7);
          setupPositionAdjustPattern();
          setupTimingPattern();
          setupTypeInfo(test, maskPattern);
          if (_typeNumber >= 7) {
            setupTypeNumber(test);
          }
          if (_dataCache == null) {
            _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
          }
          mapData(_dataCache, maskPattern);
        };
        var setupPositionProbePattern = function(row, col) {
          for (var r = -1; r <= 7; r += 1) {
            if (row + r <= -1 || _moduleCount <= row + r) continue;
            for (var c = -1; c <= 7; c += 1) {
              if (col + c <= -1 || _moduleCount <= col + c) continue;
              if (0 <= r && r <= 6 && (c == 0 || c == 6) || 0 <= c && c <= 6 && (r == 0 || r == 6) || 2 <= r && r <= 4 && 2 <= c && c <= 4) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        };
        var getBestMaskPattern = function() {
          var minLostPoint = 0;
          var pattern = 0;
          for (var i = 0; i < 8; i += 1) {
            makeImpl(true, i);
            var lostPoint = QRUtil.getLostPoint(_this);
            if (i == 0 || minLostPoint > lostPoint) {
              minLostPoint = lostPoint;
              pattern = i;
            }
          }
          return pattern;
        };
        var setupTimingPattern = function() {
          for (var r = 8; r < _moduleCount - 8; r += 1) {
            if (_modules[r][6] != null) {
              continue;
            }
            _modules[r][6] = r % 2 == 0;
          }
          for (var c = 8; c < _moduleCount - 8; c += 1) {
            if (_modules[6][c] != null) {
              continue;
            }
            _modules[6][c] = c % 2 == 0;
          }
        };
        var setupPositionAdjustPattern = function() {
          var pos = QRUtil.getPatternPosition(_typeNumber);
          for (var i = 0; i < pos.length; i += 1) {
            for (var j = 0; j < pos.length; j += 1) {
              var row = pos[i];
              var col = pos[j];
              if (_modules[row][col] != null) {
                continue;
              }
              for (var r = -2; r <= 2; r += 1) {
                for (var c = -2; c <= 2; c += 1) {
                  if (r == -2 || r == 2 || c == -2 || c == 2 || r == 0 && c == 0) {
                    _modules[row + r][col + c] = true;
                  } else {
                    _modules[row + r][col + c] = false;
                  }
                }
              }
            }
          }
        };
        var setupTypeNumber = function(test) {
          var bits = QRUtil.getBCHTypeNumber(_typeNumber);
          for (var i = 0; i < 18; i += 1) {
            var mod = !test && (bits >> i & 1) == 1;
            _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
          }
          for (var i = 0; i < 18; i += 1) {
            var mod = !test && (bits >> i & 1) == 1;
            _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
          }
        };
        var setupTypeInfo = function(test, maskPattern) {
          var data = _errorCorrectionLevel << 3 | maskPattern;
          var bits = QRUtil.getBCHTypeInfo(data);
          for (var i = 0; i < 15; i += 1) {
            var mod = !test && (bits >> i & 1) == 1;
            if (i < 6) {
              _modules[i][8] = mod;
            } else if (i < 8) {
              _modules[i + 1][8] = mod;
            } else {
              _modules[_moduleCount - 15 + i][8] = mod;
            }
          }
          for (var i = 0; i < 15; i += 1) {
            var mod = !test && (bits >> i & 1) == 1;
            if (i < 8) {
              _modules[8][_moduleCount - i - 1] = mod;
            } else if (i < 9) {
              _modules[8][15 - i - 1 + 1] = mod;
            } else {
              _modules[8][15 - i - 1] = mod;
            }
          }
          _modules[_moduleCount - 8][8] = !test;
        };
        var mapData = function(data, maskPattern) {
          var inc = -1;
          var row = _moduleCount - 1;
          var bitIndex = 7;
          var byteIndex = 0;
          var maskFunc = QRUtil.getMaskFunction(maskPattern);
          for (var col = _moduleCount - 1; col > 0; col -= 2) {
            if (col == 6) col -= 1;
            while (true) {
              for (var c = 0; c < 2; c += 1) {
                if (_modules[row][col - c] == null) {
                  var dark = false;
                  if (byteIndex < data.length) {
                    dark = (data[byteIndex] >>> bitIndex & 1) == 1;
                  }
                  var mask = maskFunc(row, col - c);
                  if (mask) {
                    dark = !dark;
                  }
                  _modules[row][col - c] = dark;
                  bitIndex -= 1;
                  if (bitIndex == -1) {
                    byteIndex += 1;
                    bitIndex = 7;
                  }
                }
              }
              row += inc;
              if (row < 0 || _moduleCount <= row) {
                row -= inc;
                inc = -inc;
                break;
              }
            }
          }
        };
        var createBytes = function(buffer, rsBlocks) {
          var offset = 0;
          var maxDcCount = 0;
          var maxEcCount = 0;
          var dcdata = new Array(rsBlocks.length);
          var ecdata = new Array(rsBlocks.length);
          for (var r = 0; r < rsBlocks.length; r += 1) {
            var dcCount = rsBlocks[r].dataCount;
            var ecCount = rsBlocks[r].totalCount - dcCount;
            maxDcCount = Math.max(maxDcCount, dcCount);
            maxEcCount = Math.max(maxEcCount, ecCount);
            dcdata[r] = new Array(dcCount);
            for (var i = 0; i < dcdata[r].length; i += 1) {
              dcdata[r][i] = 255 & buffer.getBuffer()[i + offset];
            }
            offset += dcCount;
            var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
            var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);
            var modPoly = rawPoly.mod(rsPoly);
            ecdata[r] = new Array(rsPoly.getLength() - 1);
            for (var i = 0; i < ecdata[r].length; i += 1) {
              var modIndex = i + modPoly.getLength() - ecdata[r].length;
              ecdata[r][i] = modIndex >= 0 ? modPoly.getAt(modIndex) : 0;
            }
          }
          var totalCodeCount = 0;
          for (var i = 0; i < rsBlocks.length; i += 1) {
            totalCodeCount += rsBlocks[i].totalCount;
          }
          var data = new Array(totalCodeCount);
          var index = 0;
          for (var i = 0; i < maxDcCount; i += 1) {
            for (var r = 0; r < rsBlocks.length; r += 1) {
              if (i < dcdata[r].length) {
                data[index] = dcdata[r][i];
                index += 1;
              }
            }
          }
          for (var i = 0; i < maxEcCount; i += 1) {
            for (var r = 0; r < rsBlocks.length; r += 1) {
              if (i < ecdata[r].length) {
                data[index] = ecdata[r][i];
                index += 1;
              }
            }
          }
          return data;
        };
        var createData = function(typeNumber2, errorCorrectionLevel2, dataList) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, errorCorrectionLevel2);
          var buffer = qrBitBuffer();
          for (var i = 0; i < dataList.length; i += 1) {
            var data = dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber2));
            data.write(buffer);
          }
          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i += 1) {
            totalDataCount += rsBlocks[i].dataCount;
          }
          if (buffer.getLengthInBits() > totalDataCount * 8) {
            throw "code length overflow. (" + buffer.getLengthInBits() + ">" + totalDataCount * 8 + ")";
          }
          if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
            buffer.put(0, 4);
          }
          while (buffer.getLengthInBits() % 8 != 0) {
            buffer.putBit(false);
          }
          while (true) {
            if (buffer.getLengthInBits() >= totalDataCount * 8) {
              break;
            }
            buffer.put(PAD0, 8);
            if (buffer.getLengthInBits() >= totalDataCount * 8) {
              break;
            }
            buffer.put(PAD1, 8);
          }
          return createBytes(buffer, rsBlocks);
        };
        _this.addData = function(data, mode) {
          mode = mode || "Byte";
          var newData = null;
          switch (mode) {
            case "Numeric":
              newData = qrNumber(data);
              break;
            case "Alphanumeric":
              newData = qrAlphaNum(data);
              break;
            case "Byte":
              newData = qr8BitByte(data);
              break;
            case "Kanji":
              newData = qrKanji(data);
              break;
            default:
              throw "mode:" + mode;
          }
          _dataList.push(newData);
          _dataCache = null;
        };
        _this.isDark = function(row, col) {
          if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
            throw row + "," + col;
          }
          return _modules[row][col];
        };
        _this.getModuleCount = function() {
          return _moduleCount;
        };
        _this.make = function() {
          if (_typeNumber < 1) {
            var typeNumber2 = 1;
            for (; typeNumber2 < 40; typeNumber2++) {
              var rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, _errorCorrectionLevel);
              var buffer = qrBitBuffer();
              for (var i = 0; i < _dataList.length; i++) {
                var data = _dataList[i];
                buffer.put(data.getMode(), 4);
                buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber2));
                data.write(buffer);
              }
              var totalDataCount = 0;
              for (var i = 0; i < rsBlocks.length; i++) {
                totalDataCount += rsBlocks[i].dataCount;
              }
              if (buffer.getLengthInBits() <= totalDataCount * 8) {
                break;
              }
            }
            _typeNumber = typeNumber2;
          }
          makeImpl(false, getBestMaskPattern());
        };
        _this.createTableTag = function(cellSize, margin) {
          cellSize = cellSize || 2;
          margin = typeof margin == "undefined" ? cellSize * 4 : margin;
          var qrHtml = "";
          qrHtml += '<table style="';
          qrHtml += " border-width: 0px; border-style: none;";
          qrHtml += " border-collapse: collapse;";
          qrHtml += " padding: 0px; margin: " + margin + "px;";
          qrHtml += '">';
          qrHtml += "<tbody>";
          for (var r = 0; r < _this.getModuleCount(); r += 1) {
            qrHtml += "<tr>";
            for (var c = 0; c < _this.getModuleCount(); c += 1) {
              qrHtml += '<td style="';
              qrHtml += " border-width: 0px; border-style: none;";
              qrHtml += " border-collapse: collapse;";
              qrHtml += " padding: 0px; margin: 0px;";
              qrHtml += " width: " + cellSize + "px;";
              qrHtml += " height: " + cellSize + "px;";
              qrHtml += " background-color: ";
              qrHtml += _this.isDark(r, c) ? "#000000" : "#ffffff";
              qrHtml += ";";
              qrHtml += '"/>';
            }
            qrHtml += "</tr>";
          }
          qrHtml += "</tbody>";
          qrHtml += "</table>";
          return qrHtml;
        };
        _this.createSvgTag = function(cellSize, margin, alt, title) {
          var opts = {};
          if (typeof arguments[0] == "object") {
            opts = arguments[0];
            cellSize = opts.cellSize;
            margin = opts.margin;
            alt = opts.alt;
            title = opts.title;
          }
          cellSize = cellSize || 2;
          margin = typeof margin == "undefined" ? cellSize * 4 : margin;
          alt = typeof alt === "string" ? { text: alt } : alt || {};
          alt.text = alt.text || null;
          alt.id = alt.text ? alt.id || "qrcode-description" : null;
          title = typeof title === "string" ? { text: title } : title || {};
          title.text = title.text || null;
          title.id = title.text ? title.id || "qrcode-title" : null;
          var size = _this.getModuleCount() * cellSize + margin * 2;
          var c, mc, r, mr, qrSvg2 = "", rect;
          rect = "l" + cellSize + ",0 0," + cellSize + " -" + cellSize + ",0 0,-" + cellSize + "z ";
          qrSvg2 += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
          qrSvg2 += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : "";
          qrSvg2 += ' viewBox="0 0 ' + size + " " + size + '" ';
          qrSvg2 += ' preserveAspectRatio="xMinYMin meet"';
          qrSvg2 += title.text || alt.text ? ' role="img" aria-labelledby="' + escapeXml([title.id, alt.id].join(" ").trim()) + '"' : "";
          qrSvg2 += ">";
          qrSvg2 += title.text ? '<title id="' + escapeXml(title.id) + '">' + escapeXml(title.text) + "</title>" : "";
          qrSvg2 += alt.text ? '<description id="' + escapeXml(alt.id) + '">' + escapeXml(alt.text) + "</description>" : "";
          qrSvg2 += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
          qrSvg2 += '<path d="';
          for (r = 0; r < _this.getModuleCount(); r += 1) {
            mr = r * cellSize + margin;
            for (c = 0; c < _this.getModuleCount(); c += 1) {
              if (_this.isDark(r, c)) {
                mc = c * cellSize + margin;
                qrSvg2 += "M" + mc + "," + mr + rect;
              }
            }
          }
          qrSvg2 += '" stroke="transparent" fill="black"/>';
          qrSvg2 += "</svg>";
          return qrSvg2;
        };
        _this.createDataURL = function(cellSize, margin) {
          cellSize = cellSize || 2;
          margin = typeof margin == "undefined" ? cellSize * 4 : margin;
          var size = _this.getModuleCount() * cellSize + margin * 2;
          var min = margin;
          var max = size - margin;
          return createDataURL(size, size, function(x, y) {
            if (min <= x && x < max && min <= y && y < max) {
              var c = Math.floor((x - min) / cellSize);
              var r = Math.floor((y - min) / cellSize);
              return _this.isDark(r, c) ? 0 : 1;
            } else {
              return 1;
            }
          });
        };
        _this.createImgTag = function(cellSize, margin, alt) {
          cellSize = cellSize || 2;
          margin = typeof margin == "undefined" ? cellSize * 4 : margin;
          var size = _this.getModuleCount() * cellSize + margin * 2;
          var img2 = "";
          img2 += "<img";
          img2 += ' src="';
          img2 += _this.createDataURL(cellSize, margin);
          img2 += '"';
          img2 += ' width="';
          img2 += size;
          img2 += '"';
          img2 += ' height="';
          img2 += size;
          img2 += '"';
          if (alt) {
            img2 += ' alt="';
            img2 += escapeXml(alt);
            img2 += '"';
          }
          img2 += "/>";
          return img2;
        };
        var escapeXml = function(s) {
          var escaped = "";
          for (var i = 0; i < s.length; i += 1) {
            var c = s.charAt(i);
            switch (c) {
              case "<":
                escaped += "&lt;";
                break;
              case ">":
                escaped += "&gt;";
                break;
              case "&":
                escaped += "&amp;";
                break;
              case '"':
                escaped += "&quot;";
                break;
              default:
                escaped += c;
                break;
            }
          }
          return escaped;
        };
        var _createHalfASCII = function(margin) {
          var cellSize = 1;
          margin = typeof margin == "undefined" ? cellSize * 2 : margin;
          var size = _this.getModuleCount() * cellSize + margin * 2;
          var min = margin;
          var max = size - margin;
          var y, x, r1, r2, p;
          var blocks = {
            "\u2588\u2588": "\u2588",
            "\u2588 ": "\u2580",
            " \u2588": "\u2584",
            "  ": " "
          };
          var blocksLastLineNoMargin = {
            "\u2588\u2588": "\u2580",
            "\u2588 ": "\u2580",
            " \u2588": " ",
            "  ": " "
          };
          var ascii = "";
          for (y = 0; y < size; y += 2) {
            r1 = Math.floor((y - min) / cellSize);
            r2 = Math.floor((y + 1 - min) / cellSize);
            for (x = 0; x < size; x += 1) {
              p = "\u2588";
              if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
                p = " ";
              }
              if (min <= x && x < max && min <= y + 1 && y + 1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
                p += " ";
              } else {
                p += "\u2588";
              }
              ascii += margin < 1 && y + 1 >= max ? blocksLastLineNoMargin[p] : blocks[p];
            }
            ascii += "\n";
          }
          if (size % 2 && margin > 0) {
            return ascii.substring(0, ascii.length - size - 1) + Array(size + 1).join("\u2580");
          }
          return ascii.substring(0, ascii.length - 1);
        };
        _this.createASCII = function(cellSize, margin) {
          cellSize = cellSize || 1;
          if (cellSize < 2) {
            return _createHalfASCII(margin);
          }
          cellSize -= 1;
          margin = typeof margin == "undefined" ? cellSize * 2 : margin;
          var size = _this.getModuleCount() * cellSize + margin * 2;
          var min = margin;
          var max = size - margin;
          var y, x, r, p;
          var white = Array(cellSize + 1).join("\u2588\u2588");
          var black = Array(cellSize + 1).join("  ");
          var ascii = "";
          var line = "";
          for (y = 0; y < size; y += 1) {
            r = Math.floor((y - min) / cellSize);
            line = "";
            for (x = 0; x < size; x += 1) {
              p = 1;
              if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
                p = 0;
              }
              line += p ? white : black;
            }
            for (r = 0; r < cellSize; r += 1) {
              ascii += line + "\n";
            }
          }
          return ascii.substring(0, ascii.length - 1);
        };
        _this.renderTo2dContext = function(context, cellSize) {
          cellSize = cellSize || 2;
          var length = _this.getModuleCount();
          for (var row = 0; row < length; row++) {
            for (var col = 0; col < length; col++) {
              context.fillStyle = _this.isDark(row, col) ? "black" : "white";
              context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
            }
          }
        };
        return _this;
      };
      qrcode3.stringToBytesFuncs = {
        "default": function(s) {
          var bytes = [];
          for (var i = 0; i < s.length; i += 1) {
            var c = s.charCodeAt(i);
            bytes.push(c & 255);
          }
          return bytes;
        }
      };
      qrcode3.stringToBytes = qrcode3.stringToBytesFuncs["default"];
      qrcode3.createStringToBytes = function(unicodeData, numChars) {
        var unicodeMap = function() {
          var bin = base64DecodeInputStream(unicodeData);
          var read = function() {
            var b = bin.read();
            if (b == -1) throw "eof";
            return b;
          };
          var count = 0;
          var unicodeMap2 = {};
          while (true) {
            var b0 = bin.read();
            if (b0 == -1) break;
            var b1 = read();
            var b2 = read();
            var b3 = read();
            var k = String.fromCharCode(b0 << 8 | b1);
            var v = b2 << 8 | b3;
            unicodeMap2[k] = v;
            count += 1;
          }
          if (count != numChars) {
            throw count + " != " + numChars;
          }
          return unicodeMap2;
        }();
        var unknownChar = "?".charCodeAt(0);
        return function(s) {
          var bytes = [];
          for (var i = 0; i < s.length; i += 1) {
            var c = s.charCodeAt(i);
            if (c < 128) {
              bytes.push(c);
            } else {
              var b = unicodeMap[s.charAt(i)];
              if (typeof b == "number") {
                if ((b & 255) == b) {
                  bytes.push(b);
                } else {
                  bytes.push(b >>> 8);
                  bytes.push(b & 255);
                }
              } else {
                bytes.push(unknownChar);
              }
            }
          }
          return bytes;
        };
      };
      var QRMode = {
        MODE_NUMBER: 1 << 0,
        MODE_ALPHA_NUM: 1 << 1,
        MODE_8BIT_BYTE: 1 << 2,
        MODE_KANJI: 1 << 3
      };
      var QRErrorCorrectionLevel = {
        L: 1,
        M: 0,
        Q: 3,
        H: 2
      };
      var QRMaskPattern = {
        PATTERN000: 0,
        PATTERN001: 1,
        PATTERN010: 2,
        PATTERN011: 3,
        PATTERN100: 4,
        PATTERN101: 5,
        PATTERN110: 6,
        PATTERN111: 7
      };
      var QRUtil = function() {
        var PATTERN_POSITION_TABLE = [
          [],
          [6, 18],
          [6, 22],
          [6, 26],
          [6, 30],
          [6, 34],
          [6, 22, 38],
          [6, 24, 42],
          [6, 26, 46],
          [6, 28, 50],
          [6, 30, 54],
          [6, 32, 58],
          [6, 34, 62],
          [6, 26, 46, 66],
          [6, 26, 48, 70],
          [6, 26, 50, 74],
          [6, 30, 54, 78],
          [6, 30, 56, 82],
          [6, 30, 58, 86],
          [6, 34, 62, 90],
          [6, 28, 50, 72, 94],
          [6, 26, 50, 74, 98],
          [6, 30, 54, 78, 102],
          [6, 28, 54, 80, 106],
          [6, 32, 58, 84, 110],
          [6, 30, 58, 86, 114],
          [6, 34, 62, 90, 118],
          [6, 26, 50, 74, 98, 122],
          [6, 30, 54, 78, 102, 126],
          [6, 26, 52, 78, 104, 130],
          [6, 30, 56, 82, 108, 134],
          [6, 34, 60, 86, 112, 138],
          [6, 30, 58, 86, 114, 142],
          [6, 34, 62, 90, 118, 146],
          [6, 30, 54, 78, 102, 126, 150],
          [6, 24, 50, 76, 102, 128, 154],
          [6, 28, 54, 80, 106, 132, 158],
          [6, 32, 58, 84, 110, 136, 162],
          [6, 26, 54, 82, 110, 138, 166],
          [6, 30, 58, 86, 114, 142, 170]
        ];
        var G15 = 1 << 10 | 1 << 8 | 1 << 5 | 1 << 4 | 1 << 2 | 1 << 1 | 1 << 0;
        var G18 = 1 << 12 | 1 << 11 | 1 << 10 | 1 << 9 | 1 << 8 | 1 << 5 | 1 << 2 | 1 << 0;
        var G15_MASK = 1 << 14 | 1 << 12 | 1 << 10 | 1 << 4 | 1 << 1;
        var _this = {};
        var getBCHDigit = function(data) {
          var digit = 0;
          while (data != 0) {
            digit += 1;
            data >>>= 1;
          }
          return digit;
        };
        _this.getBCHTypeInfo = function(data) {
          var d = data << 10;
          while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
            d ^= G15 << getBCHDigit(d) - getBCHDigit(G15);
          }
          return (data << 10 | d) ^ G15_MASK;
        };
        _this.getBCHTypeNumber = function(data) {
          var d = data << 12;
          while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
            d ^= G18 << getBCHDigit(d) - getBCHDigit(G18);
          }
          return data << 12 | d;
        };
        _this.getPatternPosition = function(typeNumber) {
          return PATTERN_POSITION_TABLE[typeNumber - 1];
        };
        _this.getMaskFunction = function(maskPattern) {
          switch (maskPattern) {
            case QRMaskPattern.PATTERN000:
              return function(i, j) {
                return (i + j) % 2 == 0;
              };
            case QRMaskPattern.PATTERN001:
              return function(i, j) {
                return i % 2 == 0;
              };
            case QRMaskPattern.PATTERN010:
              return function(i, j) {
                return j % 3 == 0;
              };
            case QRMaskPattern.PATTERN011:
              return function(i, j) {
                return (i + j) % 3 == 0;
              };
            case QRMaskPattern.PATTERN100:
              return function(i, j) {
                return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 == 0;
              };
            case QRMaskPattern.PATTERN101:
              return function(i, j) {
                return i * j % 2 + i * j % 3 == 0;
              };
            case QRMaskPattern.PATTERN110:
              return function(i, j) {
                return (i * j % 2 + i * j % 3) % 2 == 0;
              };
            case QRMaskPattern.PATTERN111:
              return function(i, j) {
                return (i * j % 3 + (i + j) % 2) % 2 == 0;
              };
            default:
              throw "bad maskPattern:" + maskPattern;
          }
        };
        _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
          var a = qrPolynomial([1], 0);
          for (var i = 0; i < errorCorrectLength; i += 1) {
            a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0));
          }
          return a;
        };
        _this.getLengthInBits = function(mode, type) {
          if (1 <= type && type < 10) {
            switch (mode) {
              case QRMode.MODE_NUMBER:
                return 10;
              case QRMode.MODE_ALPHA_NUM:
                return 9;
              case QRMode.MODE_8BIT_BYTE:
                return 8;
              case QRMode.MODE_KANJI:
                return 8;
              default:
                throw "mode:" + mode;
            }
          } else if (type < 27) {
            switch (mode) {
              case QRMode.MODE_NUMBER:
                return 12;
              case QRMode.MODE_ALPHA_NUM:
                return 11;
              case QRMode.MODE_8BIT_BYTE:
                return 16;
              case QRMode.MODE_KANJI:
                return 10;
              default:
                throw "mode:" + mode;
            }
          } else if (type < 41) {
            switch (mode) {
              case QRMode.MODE_NUMBER:
                return 14;
              case QRMode.MODE_ALPHA_NUM:
                return 13;
              case QRMode.MODE_8BIT_BYTE:
                return 16;
              case QRMode.MODE_KANJI:
                return 12;
              default:
                throw "mode:" + mode;
            }
          } else {
            throw "type:" + type;
          }
        };
        _this.getLostPoint = function(qrcode4) {
          var moduleCount = qrcode4.getModuleCount();
          var lostPoint = 0;
          for (var row = 0; row < moduleCount; row += 1) {
            for (var col = 0; col < moduleCount; col += 1) {
              var sameCount = 0;
              var dark = qrcode4.isDark(row, col);
              for (var r = -1; r <= 1; r += 1) {
                if (row + r < 0 || moduleCount <= row + r) {
                  continue;
                }
                for (var c = -1; c <= 1; c += 1) {
                  if (col + c < 0 || moduleCount <= col + c) {
                    continue;
                  }
                  if (r == 0 && c == 0) {
                    continue;
                  }
                  if (dark == qrcode4.isDark(row + r, col + c)) {
                    sameCount += 1;
                  }
                }
              }
              if (sameCount > 5) {
                lostPoint += 3 + sameCount - 5;
              }
            }
          }
          ;
          for (var row = 0; row < moduleCount - 1; row += 1) {
            for (var col = 0; col < moduleCount - 1; col += 1) {
              var count = 0;
              if (qrcode4.isDark(row, col)) count += 1;
              if (qrcode4.isDark(row + 1, col)) count += 1;
              if (qrcode4.isDark(row, col + 1)) count += 1;
              if (qrcode4.isDark(row + 1, col + 1)) count += 1;
              if (count == 0 || count == 4) {
                lostPoint += 3;
              }
            }
          }
          for (var row = 0; row < moduleCount; row += 1) {
            for (var col = 0; col < moduleCount - 6; col += 1) {
              if (qrcode4.isDark(row, col) && !qrcode4.isDark(row, col + 1) && qrcode4.isDark(row, col + 2) && qrcode4.isDark(row, col + 3) && qrcode4.isDark(row, col + 4) && !qrcode4.isDark(row, col + 5) && qrcode4.isDark(row, col + 6)) {
                lostPoint += 40;
              }
            }
          }
          for (var col = 0; col < moduleCount; col += 1) {
            for (var row = 0; row < moduleCount - 6; row += 1) {
              if (qrcode4.isDark(row, col) && !qrcode4.isDark(row + 1, col) && qrcode4.isDark(row + 2, col) && qrcode4.isDark(row + 3, col) && qrcode4.isDark(row + 4, col) && !qrcode4.isDark(row + 5, col) && qrcode4.isDark(row + 6, col)) {
                lostPoint += 40;
              }
            }
          }
          var darkCount = 0;
          for (var col = 0; col < moduleCount; col += 1) {
            for (var row = 0; row < moduleCount; row += 1) {
              if (qrcode4.isDark(row, col)) {
                darkCount += 1;
              }
            }
          }
          var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
          lostPoint += ratio * 10;
          return lostPoint;
        };
        return _this;
      }();
      var QRMath = function() {
        var EXP_TABLE = new Array(256);
        var LOG_TABLE = new Array(256);
        for (var i = 0; i < 8; i += 1) {
          EXP_TABLE[i] = 1 << i;
        }
        for (var i = 8; i < 256; i += 1) {
          EXP_TABLE[i] = EXP_TABLE[i - 4] ^ EXP_TABLE[i - 5] ^ EXP_TABLE[i - 6] ^ EXP_TABLE[i - 8];
        }
        for (var i = 0; i < 255; i += 1) {
          LOG_TABLE[EXP_TABLE[i]] = i;
        }
        var _this = {};
        _this.glog = function(n) {
          if (n < 1) {
            throw "glog(" + n + ")";
          }
          return LOG_TABLE[n];
        };
        _this.gexp = function(n) {
          while (n < 0) {
            n += 255;
          }
          while (n >= 256) {
            n -= 255;
          }
          return EXP_TABLE[n];
        };
        return _this;
      }();
      function qrPolynomial(num, shift) {
        if (typeof num.length == "undefined") {
          throw num.length + "/" + shift;
        }
        var _num = function() {
          var offset = 0;
          while (offset < num.length && num[offset] == 0) {
            offset += 1;
          }
          var _num2 = new Array(num.length - offset + shift);
          for (var i = 0; i < num.length - offset; i += 1) {
            _num2[i] = num[i + offset];
          }
          return _num2;
        }();
        var _this = {};
        _this.getAt = function(index) {
          return _num[index];
        };
        _this.getLength = function() {
          return _num.length;
        };
        _this.multiply = function(e2) {
          var num2 = new Array(_this.getLength() + e2.getLength() - 1);
          for (var i = 0; i < _this.getLength(); i += 1) {
            for (var j = 0; j < e2.getLength(); j += 1) {
              num2[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i)) + QRMath.glog(e2.getAt(j)));
            }
          }
          return qrPolynomial(num2, 0);
        };
        _this.mod = function(e2) {
          if (_this.getLength() - e2.getLength() < 0) {
            return _this;
          }
          var ratio = QRMath.glog(_this.getAt(0)) - QRMath.glog(e2.getAt(0));
          var num2 = new Array(_this.getLength());
          for (var i = 0; i < _this.getLength(); i += 1) {
            num2[i] = _this.getAt(i);
          }
          for (var i = 0; i < e2.getLength(); i += 1) {
            num2[i] ^= QRMath.gexp(QRMath.glog(e2.getAt(i)) + ratio);
          }
          return qrPolynomial(num2, 0).mod(e2);
        };
        return _this;
      }
      ;
      var QRRSBlock = function() {
        var RS_BLOCK_TABLE = [
          // L
          // M
          // Q
          // H
          // 1
          [1, 26, 19],
          [1, 26, 16],
          [1, 26, 13],
          [1, 26, 9],
          // 2
          [1, 44, 34],
          [1, 44, 28],
          [1, 44, 22],
          [1, 44, 16],
          // 3
          [1, 70, 55],
          [1, 70, 44],
          [2, 35, 17],
          [2, 35, 13],
          // 4
          [1, 100, 80],
          [2, 50, 32],
          [2, 50, 24],
          [4, 25, 9],
          // 5
          [1, 134, 108],
          [2, 67, 43],
          [2, 33, 15, 2, 34, 16],
          [2, 33, 11, 2, 34, 12],
          // 6
          [2, 86, 68],
          [4, 43, 27],
          [4, 43, 19],
          [4, 43, 15],
          // 7
          [2, 98, 78],
          [4, 49, 31],
          [2, 32, 14, 4, 33, 15],
          [4, 39, 13, 1, 40, 14],
          // 8
          [2, 121, 97],
          [2, 60, 38, 2, 61, 39],
          [4, 40, 18, 2, 41, 19],
          [4, 40, 14, 2, 41, 15],
          // 9
          [2, 146, 116],
          [3, 58, 36, 2, 59, 37],
          [4, 36, 16, 4, 37, 17],
          [4, 36, 12, 4, 37, 13],
          // 10
          [2, 86, 68, 2, 87, 69],
          [4, 69, 43, 1, 70, 44],
          [6, 43, 19, 2, 44, 20],
          [6, 43, 15, 2, 44, 16],
          // 11
          [4, 101, 81],
          [1, 80, 50, 4, 81, 51],
          [4, 50, 22, 4, 51, 23],
          [3, 36, 12, 8, 37, 13],
          // 12
          [2, 116, 92, 2, 117, 93],
          [6, 58, 36, 2, 59, 37],
          [4, 46, 20, 6, 47, 21],
          [7, 42, 14, 4, 43, 15],
          // 13
          [4, 133, 107],
          [8, 59, 37, 1, 60, 38],
          [8, 44, 20, 4, 45, 21],
          [12, 33, 11, 4, 34, 12],
          // 14
          [3, 145, 115, 1, 146, 116],
          [4, 64, 40, 5, 65, 41],
          [11, 36, 16, 5, 37, 17],
          [11, 36, 12, 5, 37, 13],
          // 15
          [5, 109, 87, 1, 110, 88],
          [5, 65, 41, 5, 66, 42],
          [5, 54, 24, 7, 55, 25],
          [11, 36, 12, 7, 37, 13],
          // 16
          [5, 122, 98, 1, 123, 99],
          [7, 73, 45, 3, 74, 46],
          [15, 43, 19, 2, 44, 20],
          [3, 45, 15, 13, 46, 16],
          // 17
          [1, 135, 107, 5, 136, 108],
          [10, 74, 46, 1, 75, 47],
          [1, 50, 22, 15, 51, 23],
          [2, 42, 14, 17, 43, 15],
          // 18
          [5, 150, 120, 1, 151, 121],
          [9, 69, 43, 4, 70, 44],
          [17, 50, 22, 1, 51, 23],
          [2, 42, 14, 19, 43, 15],
          // 19
          [3, 141, 113, 4, 142, 114],
          [3, 70, 44, 11, 71, 45],
          [17, 47, 21, 4, 48, 22],
          [9, 39, 13, 16, 40, 14],
          // 20
          [3, 135, 107, 5, 136, 108],
          [3, 67, 41, 13, 68, 42],
          [15, 54, 24, 5, 55, 25],
          [15, 43, 15, 10, 44, 16],
          // 21
          [4, 144, 116, 4, 145, 117],
          [17, 68, 42],
          [17, 50, 22, 6, 51, 23],
          [19, 46, 16, 6, 47, 17],
          // 22
          [2, 139, 111, 7, 140, 112],
          [17, 74, 46],
          [7, 54, 24, 16, 55, 25],
          [34, 37, 13],
          // 23
          [4, 151, 121, 5, 152, 122],
          [4, 75, 47, 14, 76, 48],
          [11, 54, 24, 14, 55, 25],
          [16, 45, 15, 14, 46, 16],
          // 24
          [6, 147, 117, 4, 148, 118],
          [6, 73, 45, 14, 74, 46],
          [11, 54, 24, 16, 55, 25],
          [30, 46, 16, 2, 47, 17],
          // 25
          [8, 132, 106, 4, 133, 107],
          [8, 75, 47, 13, 76, 48],
          [7, 54, 24, 22, 55, 25],
          [22, 45, 15, 13, 46, 16],
          // 26
          [10, 142, 114, 2, 143, 115],
          [19, 74, 46, 4, 75, 47],
          [28, 50, 22, 6, 51, 23],
          [33, 46, 16, 4, 47, 17],
          // 27
          [8, 152, 122, 4, 153, 123],
          [22, 73, 45, 3, 74, 46],
          [8, 53, 23, 26, 54, 24],
          [12, 45, 15, 28, 46, 16],
          // 28
          [3, 147, 117, 10, 148, 118],
          [3, 73, 45, 23, 74, 46],
          [4, 54, 24, 31, 55, 25],
          [11, 45, 15, 31, 46, 16],
          // 29
          [7, 146, 116, 7, 147, 117],
          [21, 73, 45, 7, 74, 46],
          [1, 53, 23, 37, 54, 24],
          [19, 45, 15, 26, 46, 16],
          // 30
          [5, 145, 115, 10, 146, 116],
          [19, 75, 47, 10, 76, 48],
          [15, 54, 24, 25, 55, 25],
          [23, 45, 15, 25, 46, 16],
          // 31
          [13, 145, 115, 3, 146, 116],
          [2, 74, 46, 29, 75, 47],
          [42, 54, 24, 1, 55, 25],
          [23, 45, 15, 28, 46, 16],
          // 32
          [17, 145, 115],
          [10, 74, 46, 23, 75, 47],
          [10, 54, 24, 35, 55, 25],
          [19, 45, 15, 35, 46, 16],
          // 33
          [17, 145, 115, 1, 146, 116],
          [14, 74, 46, 21, 75, 47],
          [29, 54, 24, 19, 55, 25],
          [11, 45, 15, 46, 46, 16],
          // 34
          [13, 145, 115, 6, 146, 116],
          [14, 74, 46, 23, 75, 47],
          [44, 54, 24, 7, 55, 25],
          [59, 46, 16, 1, 47, 17],
          // 35
          [12, 151, 121, 7, 152, 122],
          [12, 75, 47, 26, 76, 48],
          [39, 54, 24, 14, 55, 25],
          [22, 45, 15, 41, 46, 16],
          // 36
          [6, 151, 121, 14, 152, 122],
          [6, 75, 47, 34, 76, 48],
          [46, 54, 24, 10, 55, 25],
          [2, 45, 15, 64, 46, 16],
          // 37
          [17, 152, 122, 4, 153, 123],
          [29, 74, 46, 14, 75, 47],
          [49, 54, 24, 10, 55, 25],
          [24, 45, 15, 46, 46, 16],
          // 38
          [4, 152, 122, 18, 153, 123],
          [13, 74, 46, 32, 75, 47],
          [48, 54, 24, 14, 55, 25],
          [42, 45, 15, 32, 46, 16],
          // 39
          [20, 147, 117, 4, 148, 118],
          [40, 75, 47, 7, 76, 48],
          [43, 54, 24, 22, 55, 25],
          [10, 45, 15, 67, 46, 16],
          // 40
          [19, 148, 118, 6, 149, 119],
          [18, 75, 47, 31, 76, 48],
          [34, 54, 24, 34, 55, 25],
          [20, 45, 15, 61, 46, 16]
        ];
        var qrRSBlock = function(totalCount, dataCount) {
          var _this2 = {};
          _this2.totalCount = totalCount;
          _this2.dataCount = dataCount;
          return _this2;
        };
        var _this = {};
        var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {
          switch (errorCorrectionLevel) {
            case QRErrorCorrectionLevel.L:
              return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
            case QRErrorCorrectionLevel.M:
              return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
            case QRErrorCorrectionLevel.Q:
              return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
            case QRErrorCorrectionLevel.H:
              return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
            default:
              return void 0;
          }
        };
        _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {
          var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);
          if (typeof rsBlock == "undefined") {
            throw "bad rs block @ typeNumber:" + typeNumber + "/errorCorrectionLevel:" + errorCorrectionLevel;
          }
          var length = rsBlock.length / 3;
          var list = [];
          for (var i = 0; i < length; i += 1) {
            var count = rsBlock[i * 3 + 0];
            var totalCount = rsBlock[i * 3 + 1];
            var dataCount = rsBlock[i * 3 + 2];
            for (var j = 0; j < count; j += 1) {
              list.push(qrRSBlock(totalCount, dataCount));
            }
          }
          return list;
        };
        return _this;
      }();
      var qrBitBuffer = function() {
        var _buffer = [];
        var _length = 0;
        var _this = {};
        _this.getBuffer = function() {
          return _buffer;
        };
        _this.getAt = function(index) {
          var bufIndex = Math.floor(index / 8);
          return (_buffer[bufIndex] >>> 7 - index % 8 & 1) == 1;
        };
        _this.put = function(num, length) {
          for (var i = 0; i < length; i += 1) {
            _this.putBit((num >>> length - i - 1 & 1) == 1);
          }
        };
        _this.getLengthInBits = function() {
          return _length;
        };
        _this.putBit = function(bit) {
          var bufIndex = Math.floor(_length / 8);
          if (_buffer.length <= bufIndex) {
            _buffer.push(0);
          }
          if (bit) {
            _buffer[bufIndex] |= 128 >>> _length % 8;
          }
          _length += 1;
        };
        return _this;
      };
      var qrNumber = function(data) {
        var _mode = QRMode.MODE_NUMBER;
        var _data = data;
        var _this = {};
        _this.getMode = function() {
          return _mode;
        };
        _this.getLength = function(buffer) {
          return _data.length;
        };
        _this.write = function(buffer) {
          var data2 = _data;
          var i = 0;
          while (i + 2 < data2.length) {
            buffer.put(strToNum(data2.substring(i, i + 3)), 10);
            i += 3;
          }
          if (i < data2.length) {
            if (data2.length - i == 1) {
              buffer.put(strToNum(data2.substring(i, i + 1)), 4);
            } else if (data2.length - i == 2) {
              buffer.put(strToNum(data2.substring(i, i + 2)), 7);
            }
          }
        };
        var strToNum = function(s) {
          var num = 0;
          for (var i = 0; i < s.length; i += 1) {
            num = num * 10 + chatToNum(s.charAt(i));
          }
          return num;
        };
        var chatToNum = function(c) {
          if ("0" <= c && c <= "9") {
            return c.charCodeAt(0) - "0".charCodeAt(0);
          }
          throw "illegal char :" + c;
        };
        return _this;
      };
      var qrAlphaNum = function(data) {
        var _mode = QRMode.MODE_ALPHA_NUM;
        var _data = data;
        var _this = {};
        _this.getMode = function() {
          return _mode;
        };
        _this.getLength = function(buffer) {
          return _data.length;
        };
        _this.write = function(buffer) {
          var s = _data;
          var i = 0;
          while (i + 1 < s.length) {
            buffer.put(
              getCode(s.charAt(i)) * 45 + getCode(s.charAt(i + 1)),
              11
            );
            i += 2;
          }
          if (i < s.length) {
            buffer.put(getCode(s.charAt(i)), 6);
          }
        };
        var getCode = function(c) {
          if ("0" <= c && c <= "9") {
            return c.charCodeAt(0) - "0".charCodeAt(0);
          } else if ("A" <= c && c <= "Z") {
            return c.charCodeAt(0) - "A".charCodeAt(0) + 10;
          } else {
            switch (c) {
              case " ":
                return 36;
              case "$":
                return 37;
              case "%":
                return 38;
              case "*":
                return 39;
              case "+":
                return 40;
              case "-":
                return 41;
              case ".":
                return 42;
              case "/":
                return 43;
              case ":":
                return 44;
              default:
                throw "illegal char :" + c;
            }
          }
        };
        return _this;
      };
      var qr8BitByte = function(data) {
        var _mode = QRMode.MODE_8BIT_BYTE;
        var _data = data;
        var _bytes = qrcode3.stringToBytes(data);
        var _this = {};
        _this.getMode = function() {
          return _mode;
        };
        _this.getLength = function(buffer) {
          return _bytes.length;
        };
        _this.write = function(buffer) {
          for (var i = 0; i < _bytes.length; i += 1) {
            buffer.put(_bytes[i], 8);
          }
        };
        return _this;
      };
      var qrKanji = function(data) {
        var _mode = QRMode.MODE_KANJI;
        var _data = data;
        var stringToBytes = qrcode3.stringToBytesFuncs["SJIS"];
        if (!stringToBytes) {
          throw "sjis not supported.";
        }
        !function(c, code) {
          var test = stringToBytes(c);
          if (test.length != 2 || (test[0] << 8 | test[1]) != code) {
            throw "sjis not supported.";
          }
        }("\u53CB", 38726);
        var _bytes = stringToBytes(data);
        var _this = {};
        _this.getMode = function() {
          return _mode;
        };
        _this.getLength = function(buffer) {
          return ~~(_bytes.length / 2);
        };
        _this.write = function(buffer) {
          var data2 = _bytes;
          var i = 0;
          while (i + 1 < data2.length) {
            var c = (255 & data2[i]) << 8 | 255 & data2[i + 1];
            if (33088 <= c && c <= 40956) {
              c -= 33088;
            } else if (57408 <= c && c <= 60351) {
              c -= 49472;
            } else {
              throw "illegal char at " + (i + 1) + "/" + c;
            }
            c = (c >>> 8 & 255) * 192 + (c & 255);
            buffer.put(c, 13);
            i += 2;
          }
          if (i < data2.length) {
            throw "illegal char at " + (i + 1);
          }
        };
        return _this;
      };
      var byteArrayOutputStream = function() {
        var _bytes = [];
        var _this = {};
        _this.writeByte = function(b) {
          _bytes.push(b & 255);
        };
        _this.writeShort = function(i) {
          _this.writeByte(i);
          _this.writeByte(i >>> 8);
        };
        _this.writeBytes = function(b, off, len) {
          off = off || 0;
          len = len || b.length;
          for (var i = 0; i < len; i += 1) {
            _this.writeByte(b[i + off]);
          }
        };
        _this.writeString = function(s) {
          for (var i = 0; i < s.length; i += 1) {
            _this.writeByte(s.charCodeAt(i));
          }
        };
        _this.toByteArray = function() {
          return _bytes;
        };
        _this.toString = function() {
          var s = "";
          s += "[";
          for (var i = 0; i < _bytes.length; i += 1) {
            if (i > 0) {
              s += ",";
            }
            s += _bytes[i];
          }
          s += "]";
          return s;
        };
        return _this;
      };
      var base64EncodeOutputStream = function() {
        var _buffer = 0;
        var _buflen = 0;
        var _length = 0;
        var _base64 = "";
        var _this = {};
        var writeEncoded = function(b) {
          _base64 += String.fromCharCode(encode(b & 63));
        };
        var encode = function(n) {
          if (n < 0) {
          } else if (n < 26) {
            return 65 + n;
          } else if (n < 52) {
            return 97 + (n - 26);
          } else if (n < 62) {
            return 48 + (n - 52);
          } else if (n == 62) {
            return 43;
          } else if (n == 63) {
            return 47;
          }
          throw "n:" + n;
        };
        _this.writeByte = function(n) {
          _buffer = _buffer << 8 | n & 255;
          _buflen += 8;
          _length += 1;
          while (_buflen >= 6) {
            writeEncoded(_buffer >>> _buflen - 6);
            _buflen -= 6;
          }
        };
        _this.flush = function() {
          if (_buflen > 0) {
            writeEncoded(_buffer << 6 - _buflen);
            _buffer = 0;
            _buflen = 0;
          }
          if (_length % 3 != 0) {
            var padlen = 3 - _length % 3;
            for (var i = 0; i < padlen; i += 1) {
              _base64 += "=";
            }
          }
        };
        _this.toString = function() {
          return _base64;
        };
        return _this;
      };
      var base64DecodeInputStream = function(str) {
        var _str = str;
        var _pos = 0;
        var _buffer = 0;
        var _buflen = 0;
        var _this = {};
        _this.read = function() {
          while (_buflen < 8) {
            if (_pos >= _str.length) {
              if (_buflen == 0) {
                return -1;
              }
              throw "unexpected end of file./" + _buflen;
            }
            var c = _str.charAt(_pos);
            _pos += 1;
            if (c == "=") {
              _buflen = 0;
              return -1;
            } else if (c.match(/^\s$/)) {
              continue;
            }
            _buffer = _buffer << 6 | decode(c.charCodeAt(0));
            _buflen += 6;
          }
          var n = _buffer >>> _buflen - 8 & 255;
          _buflen -= 8;
          return n;
        };
        var decode = function(c) {
          if (65 <= c && c <= 90) {
            return c - 65;
          } else if (97 <= c && c <= 122) {
            return c - 97 + 26;
          } else if (48 <= c && c <= 57) {
            return c - 48 + 52;
          } else if (c == 43) {
            return 62;
          } else if (c == 47) {
            return 63;
          } else {
            throw "c:" + c;
          }
        };
        return _this;
      };
      var gifImage = function(width, height) {
        var _width = width;
        var _height = height;
        var _data = new Array(width * height);
        var _this = {};
        _this.setPixel = function(x, y, pixel) {
          _data[y * _width + x] = pixel;
        };
        _this.write = function(out) {
          out.writeString("GIF87a");
          out.writeShort(_width);
          out.writeShort(_height);
          out.writeByte(128);
          out.writeByte(0);
          out.writeByte(0);
          out.writeByte(0);
          out.writeByte(0);
          out.writeByte(0);
          out.writeByte(255);
          out.writeByte(255);
          out.writeByte(255);
          out.writeString(",");
          out.writeShort(0);
          out.writeShort(0);
          out.writeShort(_width);
          out.writeShort(_height);
          out.writeByte(0);
          var lzwMinCodeSize = 2;
          var raster = getLZWRaster(lzwMinCodeSize);
          out.writeByte(lzwMinCodeSize);
          var offset = 0;
          while (raster.length - offset > 255) {
            out.writeByte(255);
            out.writeBytes(raster, offset, 255);
            offset += 255;
          }
          out.writeByte(raster.length - offset);
          out.writeBytes(raster, offset, raster.length - offset);
          out.writeByte(0);
          out.writeString(";");
        };
        var bitOutputStream = function(out) {
          var _out = out;
          var _bitLength = 0;
          var _bitBuffer = 0;
          var _this2 = {};
          _this2.write = function(data, length) {
            if (data >>> length != 0) {
              throw "length over";
            }
            while (_bitLength + length >= 8) {
              _out.writeByte(255 & (data << _bitLength | _bitBuffer));
              length -= 8 - _bitLength;
              data >>>= 8 - _bitLength;
              _bitBuffer = 0;
              _bitLength = 0;
            }
            _bitBuffer = data << _bitLength | _bitBuffer;
            _bitLength = _bitLength + length;
          };
          _this2.flush = function() {
            if (_bitLength > 0) {
              _out.writeByte(_bitBuffer);
            }
          };
          return _this2;
        };
        var getLZWRaster = function(lzwMinCodeSize) {
          var clearCode = 1 << lzwMinCodeSize;
          var endCode = (1 << lzwMinCodeSize) + 1;
          var bitLength = lzwMinCodeSize + 1;
          var table = lzwTable();
          for (var i = 0; i < clearCode; i += 1) {
            table.add(String.fromCharCode(i));
          }
          table.add(String.fromCharCode(clearCode));
          table.add(String.fromCharCode(endCode));
          var byteOut = byteArrayOutputStream();
          var bitOut = bitOutputStream(byteOut);
          bitOut.write(clearCode, bitLength);
          var dataIndex = 0;
          var s = String.fromCharCode(_data[dataIndex]);
          dataIndex += 1;
          while (dataIndex < _data.length) {
            var c = String.fromCharCode(_data[dataIndex]);
            dataIndex += 1;
            if (table.contains(s + c)) {
              s = s + c;
            } else {
              bitOut.write(table.indexOf(s), bitLength);
              if (table.size() < 4095) {
                if (table.size() == 1 << bitLength) {
                  bitLength += 1;
                }
                table.add(s + c);
              }
              s = c;
            }
          }
          bitOut.write(table.indexOf(s), bitLength);
          bitOut.write(endCode, bitLength);
          bitOut.flush();
          return byteOut.toByteArray();
        };
        var lzwTable = function() {
          var _map = {};
          var _size = 0;
          var _this2 = {};
          _this2.add = function(key) {
            if (_this2.contains(key)) {
              throw "dup key:" + key;
            }
            _map[key] = _size;
            _size += 1;
          };
          _this2.size = function() {
            return _size;
          };
          _this2.indexOf = function(key) {
            return _map[key];
          };
          _this2.contains = function(key) {
            return typeof _map[key] != "undefined";
          };
          return _this2;
        };
        return _this;
      };
      var createDataURL = function(width, height, getPixel) {
        var gif = gifImage(width, height);
        for (var y = 0; y < height; y += 1) {
          for (var x = 0; x < width; x += 1) {
            gif.setPixel(x, y, getPixel(x, y));
          }
        }
        var b = byteArrayOutputStream();
        gif.write(b);
        var base64 = base64EncodeOutputStream();
        var bytes = b.toByteArray();
        for (var i = 0; i < bytes.length; i += 1) {
          base64.writeByte(bytes[i]);
        }
        base64.flush();
        return "data:image/gif;base64," + base64;
      };
      return qrcode3;
    }();
    !function() {
      qrcode2.stringToBytesFuncs["UTF-8"] = function(s) {
        function toUTF8Array(str) {
          var utf8 = [];
          for (var i = 0; i < str.length; i++) {
            var charcode = str.charCodeAt(i);
            if (charcode < 128) utf8.push(charcode);
            else if (charcode < 2048) {
              utf8.push(
                192 | charcode >> 6,
                128 | charcode & 63
              );
            } else if (charcode < 55296 || charcode >= 57344) {
              utf8.push(
                224 | charcode >> 12,
                128 | charcode >> 6 & 63,
                128 | charcode & 63
              );
            } else {
              i++;
              charcode = 65536 + ((charcode & 1023) << 10 | str.charCodeAt(i) & 1023);
              utf8.push(
                240 | charcode >> 18,
                128 | charcode >> 12 & 63,
                128 | charcode >> 6 & 63,
                128 | charcode & 63
              );
            }
          }
          return utf8;
        }
        return toUTF8Array(s);
      };
    }();
    (function(factory) {
      if (typeof define === "function" && define.amd) {
        define([], factory);
      } else if (typeof exports === "object") {
        module.exports = factory();
      }
    })(function() {
      return qrcode2;
    });
  }
});

// node_modules/zod/v3/external.js
var external_exports = {};
__export(external_exports, {
  BRAND: () => BRAND,
  DIRTY: () => DIRTY,
  EMPTY_PATH: () => EMPTY_PATH,
  INVALID: () => INVALID,
  NEVER: () => NEVER,
  OK: () => OK,
  ParseStatus: () => ParseStatus,
  Schema: () => ZodType,
  ZodAny: () => ZodAny,
  ZodArray: () => ZodArray,
  ZodBigInt: () => ZodBigInt,
  ZodBoolean: () => ZodBoolean,
  ZodBranded: () => ZodBranded,
  ZodCatch: () => ZodCatch,
  ZodDate: () => ZodDate,
  ZodDefault: () => ZodDefault,
  ZodDiscriminatedUnion: () => ZodDiscriminatedUnion,
  ZodEffects: () => ZodEffects,
  ZodEnum: () => ZodEnum,
  ZodError: () => ZodError,
  ZodFirstPartyTypeKind: () => ZodFirstPartyTypeKind,
  ZodFunction: () => ZodFunction,
  ZodIntersection: () => ZodIntersection,
  ZodIssueCode: () => ZodIssueCode,
  ZodLazy: () => ZodLazy,
  ZodLiteral: () => ZodLiteral,
  ZodMap: () => ZodMap,
  ZodNaN: () => ZodNaN,
  ZodNativeEnum: () => ZodNativeEnum,
  ZodNever: () => ZodNever,
  ZodNull: () => ZodNull,
  ZodNullable: () => ZodNullable,
  ZodNumber: () => ZodNumber,
  ZodObject: () => ZodObject,
  ZodOptional: () => ZodOptional,
  ZodParsedType: () => ZodParsedType,
  ZodPipeline: () => ZodPipeline,
  ZodPromise: () => ZodPromise,
  ZodReadonly: () => ZodReadonly,
  ZodRecord: () => ZodRecord,
  ZodSchema: () => ZodType,
  ZodSet: () => ZodSet,
  ZodString: () => ZodString,
  ZodSymbol: () => ZodSymbol,
  ZodTransformer: () => ZodEffects,
  ZodTuple: () => ZodTuple,
  ZodType: () => ZodType,
  ZodUndefined: () => ZodUndefined,
  ZodUnion: () => ZodUnion,
  ZodUnknown: () => ZodUnknown,
  ZodVoid: () => ZodVoid,
  addIssueToContext: () => addIssueToContext,
  any: () => anyType,
  array: () => arrayType,
  bigint: () => bigIntType,
  boolean: () => booleanType,
  coerce: () => coerce,
  custom: () => custom,
  date: () => dateType,
  datetimeRegex: () => datetimeRegex,
  defaultErrorMap: () => en_default,
  discriminatedUnion: () => discriminatedUnionType,
  effect: () => effectsType,
  enum: () => enumType,
  function: () => functionType,
  getErrorMap: () => getErrorMap,
  getParsedType: () => getParsedType,
  instanceof: () => instanceOfType,
  intersection: () => intersectionType,
  isAborted: () => isAborted,
  isAsync: () => isAsync,
  isDirty: () => isDirty,
  isValid: () => isValid,
  late: () => late,
  lazy: () => lazyType,
  literal: () => literalType,
  makeIssue: () => makeIssue,
  map: () => mapType,
  nan: () => nanType,
  nativeEnum: () => nativeEnumType,
  never: () => neverType,
  null: () => nullType,
  nullable: () => nullableType,
  number: () => numberType,
  object: () => objectType,
  objectUtil: () => objectUtil,
  oboolean: () => oboolean,
  onumber: () => onumber,
  optional: () => optionalType,
  ostring: () => ostring,
  pipeline: () => pipelineType,
  preprocess: () => preprocessType,
  promise: () => promiseType,
  quotelessJson: () => quotelessJson,
  record: () => recordType,
  set: () => setType,
  setErrorMap: () => setErrorMap,
  strictObject: () => strictObjectType,
  string: () => stringType,
  symbol: () => symbolType,
  transformer: () => effectsType,
  tuple: () => tupleType,
  undefined: () => undefinedType,
  union: () => unionType,
  unknown: () => unknownType,
  util: () => util,
  void: () => voidType
});

// node_modules/zod/v3/helpers/util.js
var util;
(function(util2) {
  util2.assertEqual = (_) => {
  };
  function assertIs(_arg) {
  }
  util2.assertIs = assertIs;
  function assertNever(_x) {
    throw new Error();
  }
  util2.assertNever = assertNever;
  util2.arrayToEnum = (items) => {
    const obj = {};
    for (const item of items) {
      obj[item] = item;
    }
    return obj;
  };
  util2.getValidEnumValues = (obj) => {
    const validKeys = util2.objectKeys(obj).filter((k) => typeof obj[obj[k]] !== "number");
    const filtered = {};
    for (const k of validKeys) {
      filtered[k] = obj[k];
    }
    return util2.objectValues(filtered);
  };
  util2.objectValues = (obj) => {
    return util2.objectKeys(obj).map(function(e2) {
      return obj[e2];
    });
  };
  util2.objectKeys = typeof Object.keys === "function" ? (obj) => Object.keys(obj) : (object) => {
    const keys = [];
    for (const key in object) {
      if (Object.prototype.hasOwnProperty.call(object, key)) {
        keys.push(key);
      }
    }
    return keys;
  };
  util2.find = (arr, checker) => {
    for (const item of arr) {
      if (checker(item))
        return item;
    }
    return void 0;
  };
  util2.isInteger = typeof Number.isInteger === "function" ? (val) => Number.isInteger(val) : (val) => typeof val === "number" && Number.isFinite(val) && Math.floor(val) === val;
  function joinValues(array, separator = " | ") {
    return array.map((val) => typeof val === "string" ? `'${val}'` : val).join(separator);
  }
  util2.joinValues = joinValues;
  util2.jsonStringifyReplacer = (_, value) => {
    if (typeof value === "bigint") {
      return value.toString();
    }
    return value;
  };
})(util || (util = {}));
var objectUtil;
(function(objectUtil2) {
  objectUtil2.mergeShapes = (first, second) => {
    return {
      ...first,
      ...second
      // second overwrites first
    };
  };
})(objectUtil || (objectUtil = {}));
var ZodParsedType = util.arrayToEnum([
  "string",
  "nan",
  "number",
  "integer",
  "float",
  "boolean",
  "date",
  "bigint",
  "symbol",
  "function",
  "undefined",
  "null",
  "array",
  "object",
  "unknown",
  "promise",
  "void",
  "never",
  "map",
  "set"
]);
var getParsedType = (data) => {
  const t = typeof data;
  switch (t) {
    case "undefined":
      return ZodParsedType.undefined;
    case "string":
      return ZodParsedType.string;
    case "number":
      return Number.isNaN(data) ? ZodParsedType.nan : ZodParsedType.number;
    case "boolean":
      return ZodParsedType.boolean;
    case "function":
      return ZodParsedType.function;
    case "bigint":
      return ZodParsedType.bigint;
    case "symbol":
      return ZodParsedType.symbol;
    case "object":
      if (Array.isArray(data)) {
        return ZodParsedType.array;
      }
      if (data === null) {
        return ZodParsedType.null;
      }
      if (data.then && typeof data.then === "function" && data.catch && typeof data.catch === "function") {
        return ZodParsedType.promise;
      }
      if (typeof Map !== "undefined" && data instanceof Map) {
        return ZodParsedType.map;
      }
      if (typeof Set !== "undefined" && data instanceof Set) {
        return ZodParsedType.set;
      }
      if (typeof Date !== "undefined" && data instanceof Date) {
        return ZodParsedType.date;
      }
      return ZodParsedType.object;
    default:
      return ZodParsedType.unknown;
  }
};

// node_modules/zod/v3/ZodError.js
var ZodIssueCode = util.arrayToEnum([
  "invalid_type",
  "invalid_literal",
  "custom",
  "invalid_union",
  "invalid_union_discriminator",
  "invalid_enum_value",
  "unrecognized_keys",
  "invalid_arguments",
  "invalid_return_type",
  "invalid_date",
  "invalid_string",
  "too_small",
  "too_big",
  "invalid_intersection_types",
  "not_multiple_of",
  "not_finite"
]);
var quotelessJson = (obj) => {
  const json = JSON.stringify(obj, null, 2);
  return json.replace(/"([^"]+)":/g, "$1:");
};
var ZodError = class _ZodError extends Error {
  get errors() {
    return this.issues;
  }
  constructor(issues) {
    super();
    this.issues = [];
    this.addIssue = (sub) => {
      this.issues = [...this.issues, sub];
    };
    this.addIssues = (subs = []) => {
      this.issues = [...this.issues, ...subs];
    };
    const actualProto = new.target.prototype;
    if (Object.setPrototypeOf) {
      Object.setPrototypeOf(this, actualProto);
    } else {
      this.__proto__ = actualProto;
    }
    this.name = "ZodError";
    this.issues = issues;
  }
  format(_mapper) {
    const mapper = _mapper || function(issue) {
      return issue.message;
    };
    const fieldErrors = { _errors: [] };
    const processError = (error) => {
      for (const issue of error.issues) {
        if (issue.code === "invalid_union") {
          issue.unionErrors.map(processError);
        } else if (issue.code === "invalid_return_type") {
          processError(issue.returnTypeError);
        } else if (issue.code === "invalid_arguments") {
          processError(issue.argumentsError);
        } else if (issue.path.length === 0) {
          fieldErrors._errors.push(mapper(issue));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < issue.path.length) {
            const el = issue.path[i];
            const terminal = i === issue.path.length - 1;
            if (!terminal) {
              curr[el] = curr[el] || { _errors: [] };
            } else {
              curr[el] = curr[el] || { _errors: [] };
              curr[el]._errors.push(mapper(issue));
            }
            curr = curr[el];
            i++;
          }
        }
      }
    };
    processError(this);
    return fieldErrors;
  }
  static assert(value) {
    if (!(value instanceof _ZodError)) {
      throw new Error(`Not a ZodError: ${value}`);
    }
  }
  toString() {
    return this.message;
  }
  get message() {
    return JSON.stringify(this.issues, util.jsonStringifyReplacer, 2);
  }
  get isEmpty() {
    return this.issues.length === 0;
  }
  flatten(mapper = (issue) => issue.message) {
    const fieldErrors = {};
    const formErrors = [];
    for (const sub of this.issues) {
      if (sub.path.length > 0) {
        const firstEl = sub.path[0];
        fieldErrors[firstEl] = fieldErrors[firstEl] || [];
        fieldErrors[firstEl].push(mapper(sub));
      } else {
        formErrors.push(mapper(sub));
      }
    }
    return { formErrors, fieldErrors };
  }
  get formErrors() {
    return this.flatten();
  }
};
ZodError.create = (issues) => {
  const error = new ZodError(issues);
  return error;
};

// node_modules/zod/v3/locales/en.js
var errorMap = (issue, _ctx) => {
  let message;
  switch (issue.code) {
    case ZodIssueCode.invalid_type:
      if (issue.received === ZodParsedType.undefined) {
        message = "Required";
      } else {
        message = `Expected ${issue.expected}, received ${issue.received}`;
      }
      break;
    case ZodIssueCode.invalid_literal:
      message = `Invalid literal value, expected ${JSON.stringify(issue.expected, util.jsonStringifyReplacer)}`;
      break;
    case ZodIssueCode.unrecognized_keys:
      message = `Unrecognized key(s) in object: ${util.joinValues(issue.keys, ", ")}`;
      break;
    case ZodIssueCode.invalid_union:
      message = `Invalid input`;
      break;
    case ZodIssueCode.invalid_union_discriminator:
      message = `Invalid discriminator value. Expected ${util.joinValues(issue.options)}`;
      break;
    case ZodIssueCode.invalid_enum_value:
      message = `Invalid enum value. Expected ${util.joinValues(issue.options)}, received '${issue.received}'`;
      break;
    case ZodIssueCode.invalid_arguments:
      message = `Invalid function arguments`;
      break;
    case ZodIssueCode.invalid_return_type:
      message = `Invalid function return type`;
      break;
    case ZodIssueCode.invalid_date:
      message = `Invalid date`;
      break;
    case ZodIssueCode.invalid_string:
      if (typeof issue.validation === "object") {
        if ("includes" in issue.validation) {
          message = `Invalid input: must include "${issue.validation.includes}"`;
          if (typeof issue.validation.position === "number") {
            message = `${message} at one or more positions greater than or equal to ${issue.validation.position}`;
          }
        } else if ("startsWith" in issue.validation) {
          message = `Invalid input: must start with "${issue.validation.startsWith}"`;
        } else if ("endsWith" in issue.validation) {
          message = `Invalid input: must end with "${issue.validation.endsWith}"`;
        } else {
          util.assertNever(issue.validation);
        }
      } else if (issue.validation !== "regex") {
        message = `Invalid ${issue.validation}`;
      } else {
        message = "Invalid";
      }
      break;
    case ZodIssueCode.too_small:
      if (issue.type === "array")
        message = `Array must contain ${issue.exact ? "exactly" : issue.inclusive ? `at least` : `more than`} ${issue.minimum} element(s)`;
      else if (issue.type === "string")
        message = `String must contain ${issue.exact ? "exactly" : issue.inclusive ? `at least` : `over`} ${issue.minimum} character(s)`;
      else if (issue.type === "number")
        message = `Number must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${issue.minimum}`;
      else if (issue.type === "bigint")
        message = `Number must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${issue.minimum}`;
      else if (issue.type === "date")
        message = `Date must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${new Date(Number(issue.minimum))}`;
      else
        message = "Invalid input";
      break;
    case ZodIssueCode.too_big:
      if (issue.type === "array")
        message = `Array must contain ${issue.exact ? `exactly` : issue.inclusive ? `at most` : `less than`} ${issue.maximum} element(s)`;
      else if (issue.type === "string")
        message = `String must contain ${issue.exact ? `exactly` : issue.inclusive ? `at most` : `under`} ${issue.maximum} character(s)`;
      else if (issue.type === "number")
        message = `Number must be ${issue.exact ? `exactly` : issue.inclusive ? `less than or equal to` : `less than`} ${issue.maximum}`;
      else if (issue.type === "bigint")
        message = `BigInt must be ${issue.exact ? `exactly` : issue.inclusive ? `less than or equal to` : `less than`} ${issue.maximum}`;
      else if (issue.type === "date")
        message = `Date must be ${issue.exact ? `exactly` : issue.inclusive ? `smaller than or equal to` : `smaller than`} ${new Date(Number(issue.maximum))}`;
      else
        message = "Invalid input";
      break;
    case ZodIssueCode.custom:
      message = `Invalid input`;
      break;
    case ZodIssueCode.invalid_intersection_types:
      message = `Intersection results could not be merged`;
      break;
    case ZodIssueCode.not_multiple_of:
      message = `Number must be a multiple of ${issue.multipleOf}`;
      break;
    case ZodIssueCode.not_finite:
      message = "Number must be finite";
      break;
    default:
      message = _ctx.defaultError;
      util.assertNever(issue);
  }
  return { message };
};
var en_default = errorMap;

// node_modules/zod/v3/errors.js
var overrideErrorMap = en_default;
function setErrorMap(map) {
  overrideErrorMap = map;
}
function getErrorMap() {
  return overrideErrorMap;
}

// node_modules/zod/v3/helpers/parseUtil.js
var makeIssue = (params) => {
  const { data, path, errorMaps, issueData } = params;
  const fullPath = [...path, ...issueData.path || []];
  const fullIssue = {
    ...issueData,
    path: fullPath
  };
  if (issueData.message !== void 0) {
    return {
      ...issueData,
      path: fullPath,
      message: issueData.message
    };
  }
  let errorMessage = "";
  const maps = errorMaps.filter((m) => !!m).slice().reverse();
  for (const map of maps) {
    errorMessage = map(fullIssue, { data, defaultError: errorMessage }).message;
  }
  return {
    ...issueData,
    path: fullPath,
    message: errorMessage
  };
};
var EMPTY_PATH = [];
function addIssueToContext(ctx, issueData) {
  const overrideMap = getErrorMap();
  const issue = makeIssue({
    issueData,
    data: ctx.data,
    path: ctx.path,
    errorMaps: [
      ctx.common.contextualErrorMap,
      // contextual error map is first priority
      ctx.schemaErrorMap,
      // then schema-bound map if available
      overrideMap,
      // then global override map
      overrideMap === en_default ? void 0 : en_default
      // then global default map
    ].filter((x) => !!x)
  });
  ctx.common.issues.push(issue);
}
var ParseStatus = class _ParseStatus {
  constructor() {
    this.value = "valid";
  }
  dirty() {
    if (this.value === "valid")
      this.value = "dirty";
  }
  abort() {
    if (this.value !== "aborted")
      this.value = "aborted";
  }
  static mergeArray(status, results) {
    const arrayValue = [];
    for (const s of results) {
      if (s.status === "aborted")
        return INVALID;
      if (s.status === "dirty")
        status.dirty();
      arrayValue.push(s.value);
    }
    return { status: status.value, value: arrayValue };
  }
  static async mergeObjectAsync(status, pairs) {
    const syncPairs = [];
    for (const pair of pairs) {
      const key = await pair.key;
      const value = await pair.value;
      syncPairs.push({
        key,
        value
      });
    }
    return _ParseStatus.mergeObjectSync(status, syncPairs);
  }
  static mergeObjectSync(status, pairs) {
    const finalObject = {};
    for (const pair of pairs) {
      const { key, value } = pair;
      if (key.status === "aborted")
        return INVALID;
      if (value.status === "aborted")
        return INVALID;
      if (key.status === "dirty")
        status.dirty();
      if (value.status === "dirty")
        status.dirty();
      if (key.value !== "__proto__" && (typeof value.value !== "undefined" || pair.alwaysSet)) {
        finalObject[key.value] = value.value;
      }
    }
    return { status: status.value, value: finalObject };
  }
};
var INVALID = Object.freeze({
  status: "aborted"
});
var DIRTY = (value) => ({ status: "dirty", value });
var OK = (value) => ({ status: "valid", value });
var isAborted = (x) => x.status === "aborted";
var isDirty = (x) => x.status === "dirty";
var isValid = (x) => x.status === "valid";
var isAsync = (x) => typeof Promise !== "undefined" && x instanceof Promise;

// node_modules/zod/v3/helpers/errorUtil.js
var errorUtil;
(function(errorUtil2) {
  errorUtil2.errToObj = (message) => typeof message === "string" ? { message } : message || {};
  errorUtil2.toString = (message) => typeof message === "string" ? message : message?.message;
})(errorUtil || (errorUtil = {}));

// node_modules/zod/v3/types.js
var ParseInputLazyPath = class {
  constructor(parent, value, path, key) {
    this._cachedPath = [];
    this.parent = parent;
    this.data = value;
    this._path = path;
    this._key = key;
  }
  get path() {
    if (!this._cachedPath.length) {
      if (Array.isArray(this._key)) {
        this._cachedPath.push(...this._path, ...this._key);
      } else {
        this._cachedPath.push(...this._path, this._key);
      }
    }
    return this._cachedPath;
  }
};
var handleResult = (ctx, result) => {
  if (isValid(result)) {
    return { success: true, data: result.value };
  } else {
    if (!ctx.common.issues.length) {
      throw new Error("Validation failed but no issues detected.");
    }
    return {
      success: false,
      get error() {
        if (this._error)
          return this._error;
        const error = new ZodError(ctx.common.issues);
        this._error = error;
        return this._error;
      }
    };
  }
};
function processCreateParams(params) {
  if (!params)
    return {};
  const { errorMap: errorMap2, invalid_type_error, required_error, description } = params;
  if (errorMap2 && (invalid_type_error || required_error)) {
    throw new Error(`Can't use "invalid_type_error" or "required_error" in conjunction with custom error map.`);
  }
  if (errorMap2)
    return { errorMap: errorMap2, description };
  const customMap = (iss, ctx) => {
    const { message } = params;
    if (iss.code === "invalid_enum_value") {
      return { message: message ?? ctx.defaultError };
    }
    if (typeof ctx.data === "undefined") {
      return { message: message ?? required_error ?? ctx.defaultError };
    }
    if (iss.code !== "invalid_type")
      return { message: ctx.defaultError };
    return { message: message ?? invalid_type_error ?? ctx.defaultError };
  };
  return { errorMap: customMap, description };
}
var ZodType = class {
  get description() {
    return this._def.description;
  }
  _getType(input) {
    return getParsedType(input.data);
  }
  _getOrReturnCtx(input, ctx) {
    return ctx || {
      common: input.parent.common,
      data: input.data,
      parsedType: getParsedType(input.data),
      schemaErrorMap: this._def.errorMap,
      path: input.path,
      parent: input.parent
    };
  }
  _processInputParams(input) {
    return {
      status: new ParseStatus(),
      ctx: {
        common: input.parent.common,
        data: input.data,
        parsedType: getParsedType(input.data),
        schemaErrorMap: this._def.errorMap,
        path: input.path,
        parent: input.parent
      }
    };
  }
  _parseSync(input) {
    const result = this._parse(input);
    if (isAsync(result)) {
      throw new Error("Synchronous parse encountered promise.");
    }
    return result;
  }
  _parseAsync(input) {
    const result = this._parse(input);
    return Promise.resolve(result);
  }
  parse(data, params) {
    const result = this.safeParse(data, params);
    if (result.success)
      return result.data;
    throw result.error;
  }
  safeParse(data, params) {
    const ctx = {
      common: {
        issues: [],
        async: params?.async ?? false,
        contextualErrorMap: params?.errorMap
      },
      path: params?.path || [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    const result = this._parseSync({ data, path: ctx.path, parent: ctx });
    return handleResult(ctx, result);
  }
  "~validate"(data) {
    const ctx = {
      common: {
        issues: [],
        async: !!this["~standard"].async
      },
      path: [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    if (!this["~standard"].async) {
      try {
        const result = this._parseSync({ data, path: [], parent: ctx });
        return isValid(result) ? {
          value: result.value
        } : {
          issues: ctx.common.issues
        };
      } catch (err) {
        if (err?.message?.toLowerCase()?.includes("encountered")) {
          this["~standard"].async = true;
        }
        ctx.common = {
          issues: [],
          async: true
        };
      }
    }
    return this._parseAsync({ data, path: [], parent: ctx }).then((result) => isValid(result) ? {
      value: result.value
    } : {
      issues: ctx.common.issues
    });
  }
  async parseAsync(data, params) {
    const result = await this.safeParseAsync(data, params);
    if (result.success)
      return result.data;
    throw result.error;
  }
  async safeParseAsync(data, params) {
    const ctx = {
      common: {
        issues: [],
        contextualErrorMap: params?.errorMap,
        async: true
      },
      path: params?.path || [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    const maybeAsyncResult = this._parse({ data, path: ctx.path, parent: ctx });
    const result = await (isAsync(maybeAsyncResult) ? maybeAsyncResult : Promise.resolve(maybeAsyncResult));
    return handleResult(ctx, result);
  }
  refine(check, message) {
    const getIssueProperties = (val) => {
      if (typeof message === "string" || typeof message === "undefined") {
        return { message };
      } else if (typeof message === "function") {
        return message(val);
      } else {
        return message;
      }
    };
    return this._refinement((val, ctx) => {
      const result = check(val);
      const setError = () => ctx.addIssue({
        code: ZodIssueCode.custom,
        ...getIssueProperties(val)
      });
      if (typeof Promise !== "undefined" && result instanceof Promise) {
        return result.then((data) => {
          if (!data) {
            setError();
            return false;
          } else {
            return true;
          }
        });
      }
      if (!result) {
        setError();
        return false;
      } else {
        return true;
      }
    });
  }
  refinement(check, refinementData) {
    return this._refinement((val, ctx) => {
      if (!check(val)) {
        ctx.addIssue(typeof refinementData === "function" ? refinementData(val, ctx) : refinementData);
        return false;
      } else {
        return true;
      }
    });
  }
  _refinement(refinement) {
    return new ZodEffects({
      schema: this,
      typeName: ZodFirstPartyTypeKind.ZodEffects,
      effect: { type: "refinement", refinement }
    });
  }
  superRefine(refinement) {
    return this._refinement(refinement);
  }
  constructor(def) {
    this.spa = this.safeParseAsync;
    this._def = def;
    this.parse = this.parse.bind(this);
    this.safeParse = this.safeParse.bind(this);
    this.parseAsync = this.parseAsync.bind(this);
    this.safeParseAsync = this.safeParseAsync.bind(this);
    this.spa = this.spa.bind(this);
    this.refine = this.refine.bind(this);
    this.refinement = this.refinement.bind(this);
    this.superRefine = this.superRefine.bind(this);
    this.optional = this.optional.bind(this);
    this.nullable = this.nullable.bind(this);
    this.nullish = this.nullish.bind(this);
    this.array = this.array.bind(this);
    this.promise = this.promise.bind(this);
    this.or = this.or.bind(this);
    this.and = this.and.bind(this);
    this.transform = this.transform.bind(this);
    this.brand = this.brand.bind(this);
    this.default = this.default.bind(this);
    this.catch = this.catch.bind(this);
    this.describe = this.describe.bind(this);
    this.pipe = this.pipe.bind(this);
    this.readonly = this.readonly.bind(this);
    this.isNullable = this.isNullable.bind(this);
    this.isOptional = this.isOptional.bind(this);
    this["~standard"] = {
      version: 1,
      vendor: "zod",
      validate: (data) => this["~validate"](data)
    };
  }
  optional() {
    return ZodOptional.create(this, this._def);
  }
  nullable() {
    return ZodNullable.create(this, this._def);
  }
  nullish() {
    return this.nullable().optional();
  }
  array() {
    return ZodArray.create(this);
  }
  promise() {
    return ZodPromise.create(this, this._def);
  }
  or(option) {
    return ZodUnion.create([this, option], this._def);
  }
  and(incoming) {
    return ZodIntersection.create(this, incoming, this._def);
  }
  transform(transform) {
    return new ZodEffects({
      ...processCreateParams(this._def),
      schema: this,
      typeName: ZodFirstPartyTypeKind.ZodEffects,
      effect: { type: "transform", transform }
    });
  }
  default(def) {
    const defaultValueFunc = typeof def === "function" ? def : () => def;
    return new ZodDefault({
      ...processCreateParams(this._def),
      innerType: this,
      defaultValue: defaultValueFunc,
      typeName: ZodFirstPartyTypeKind.ZodDefault
    });
  }
  brand() {
    return new ZodBranded({
      typeName: ZodFirstPartyTypeKind.ZodBranded,
      type: this,
      ...processCreateParams(this._def)
    });
  }
  catch(def) {
    const catchValueFunc = typeof def === "function" ? def : () => def;
    return new ZodCatch({
      ...processCreateParams(this._def),
      innerType: this,
      catchValue: catchValueFunc,
      typeName: ZodFirstPartyTypeKind.ZodCatch
    });
  }
  describe(description) {
    const This = this.constructor;
    return new This({
      ...this._def,
      description
    });
  }
  pipe(target) {
    return ZodPipeline.create(this, target);
  }
  readonly() {
    return ZodReadonly.create(this);
  }
  isOptional() {
    return this.safeParse(void 0).success;
  }
  isNullable() {
    return this.safeParse(null).success;
  }
};
var cuidRegex = /^c[^\s-]{8,}$/i;
var cuid2Regex = /^[0-9a-z]+$/;
var ulidRegex = /^[0-9A-HJKMNP-TV-Z]{26}$/i;
var uuidRegex = /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/i;
var nanoidRegex = /^[a-z0-9_-]{21}$/i;
var jwtRegex = /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/;
var durationRegex = /^[-+]?P(?!$)(?:(?:[-+]?\d+Y)|(?:[-+]?\d+[.,]\d+Y$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:(?:[-+]?\d+W)|(?:[-+]?\d+[.,]\d+W$))?(?:(?:[-+]?\d+D)|(?:[-+]?\d+[.,]\d+D$))?(?:T(?=[\d+-])(?:(?:[-+]?\d+H)|(?:[-+]?\d+[.,]\d+H$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:[-+]?\d+(?:[.,]\d+)?S)?)??$/;
var emailRegex = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-\.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9\-]*\.)+[A-Z]{2,}$/i;
var _emojiRegex = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
var emojiRegex;
var ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv4CidrRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/(3[0-2]|[12]?[0-9])$/;
var ipv6Regex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))$/;
var ipv6CidrRegex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64Regex = /^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$/;
var base64urlRegex = /^([0-9a-zA-Z-_]{4})*(([0-9a-zA-Z-_]{2}(==)?)|([0-9a-zA-Z-_]{3}(=)?))?$/;
var dateRegexSource = `((\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-((0[13578]|1[02])-(0[1-9]|[12]\\d|3[01])|(0[469]|11)-(0[1-9]|[12]\\d|30)|(02)-(0[1-9]|1\\d|2[0-8])))`;
var dateRegex = new RegExp(`^${dateRegexSource}$`);
function timeRegexSource(args) {
  let secondsRegexSource = `[0-5]\\d`;
  if (args.precision) {
    secondsRegexSource = `${secondsRegexSource}\\.\\d{${args.precision}}`;
  } else if (args.precision == null) {
    secondsRegexSource = `${secondsRegexSource}(\\.\\d+)?`;
  }
  const secondsQuantifier = args.precision ? "+" : "?";
  return `([01]\\d|2[0-3]):[0-5]\\d(:${secondsRegexSource})${secondsQuantifier}`;
}
function timeRegex(args) {
  return new RegExp(`^${timeRegexSource(args)}$`);
}
function datetimeRegex(args) {
  let regex = `${dateRegexSource}T${timeRegexSource(args)}`;
  const opts = [];
  opts.push(args.local ? `Z?` : `Z`);
  if (args.offset)
    opts.push(`([+-]\\d{2}:?\\d{2})`);
  regex = `${regex}(${opts.join("|")})`;
  return new RegExp(`^${regex}$`);
}
function isValidIP(ip, version) {
  if ((version === "v4" || !version) && ipv4Regex.test(ip)) {
    return true;
  }
  if ((version === "v6" || !version) && ipv6Regex.test(ip)) {
    return true;
  }
  return false;
}
function isValidJWT(jwt, alg) {
  if (!jwtRegex.test(jwt))
    return false;
  try {
    const [header] = jwt.split(".");
    if (!header)
      return false;
    const base64 = header.replace(/-/g, "+").replace(/_/g, "/").padEnd(header.length + (4 - header.length % 4) % 4, "=");
    const decoded = JSON.parse(atob(base64));
    if (typeof decoded !== "object" || decoded === null)
      return false;
    if ("typ" in decoded && decoded?.typ !== "JWT")
      return false;
    if (!decoded.alg)
      return false;
    if (alg && decoded.alg !== alg)
      return false;
    return true;
  } catch {
    return false;
  }
}
function isValidCidr(ip, version) {
  if ((version === "v4" || !version) && ipv4CidrRegex.test(ip)) {
    return true;
  }
  if ((version === "v6" || !version) && ipv6CidrRegex.test(ip)) {
    return true;
  }
  return false;
}
var ZodString = class _ZodString extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = String(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.string) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.string,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    const status = new ParseStatus();
    let ctx = void 0;
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        if (input.data.length < check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            minimum: check.value,
            type: "string",
            inclusive: true,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        if (input.data.length > check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            maximum: check.value,
            type: "string",
            inclusive: true,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "length") {
        const tooBig = input.data.length > check.value;
        const tooSmall = input.data.length < check.value;
        if (tooBig || tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          if (tooBig) {
            addIssueToContext(ctx, {
              code: ZodIssueCode.too_big,
              maximum: check.value,
              type: "string",
              inclusive: true,
              exact: true,
              message: check.message
            });
          } else if (tooSmall) {
            addIssueToContext(ctx, {
              code: ZodIssueCode.too_small,
              minimum: check.value,
              type: "string",
              inclusive: true,
              exact: true,
              message: check.message
            });
          }
          status.dirty();
        }
      } else if (check.kind === "email") {
        if (!emailRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "email",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "emoji") {
        if (!emojiRegex) {
          emojiRegex = new RegExp(_emojiRegex, "u");
        }
        if (!emojiRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "emoji",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "uuid") {
        if (!uuidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "uuid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "nanoid") {
        if (!nanoidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "nanoid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cuid") {
        if (!cuidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cuid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cuid2") {
        if (!cuid2Regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cuid2",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "ulid") {
        if (!ulidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "ulid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "url") {
        try {
          new URL(input.data);
        } catch {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "url",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "regex") {
        check.regex.lastIndex = 0;
        const testResult = check.regex.test(input.data);
        if (!testResult) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "regex",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "trim") {
        input.data = input.data.trim();
      } else if (check.kind === "includes") {
        if (!input.data.includes(check.value, check.position)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { includes: check.value, position: check.position },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "toLowerCase") {
        input.data = input.data.toLowerCase();
      } else if (check.kind === "toUpperCase") {
        input.data = input.data.toUpperCase();
      } else if (check.kind === "startsWith") {
        if (!input.data.startsWith(check.value)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { startsWith: check.value },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "endsWith") {
        if (!input.data.endsWith(check.value)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { endsWith: check.value },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "datetime") {
        const regex = datetimeRegex(check);
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "datetime",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "date") {
        const regex = dateRegex;
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "date",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "time") {
        const regex = timeRegex(check);
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "time",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "duration") {
        if (!durationRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "duration",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "ip") {
        if (!isValidIP(input.data, check.version)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "ip",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "jwt") {
        if (!isValidJWT(input.data, check.alg)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "jwt",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cidr") {
        if (!isValidCidr(input.data, check.version)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cidr",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "base64") {
        if (!base64Regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "base64",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "base64url") {
        if (!base64urlRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "base64url",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  _regex(regex, validation, message) {
    return this.refinement((data) => regex.test(data), {
      validation,
      code: ZodIssueCode.invalid_string,
      ...errorUtil.errToObj(message)
    });
  }
  _addCheck(check) {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  email(message) {
    return this._addCheck({ kind: "email", ...errorUtil.errToObj(message) });
  }
  url(message) {
    return this._addCheck({ kind: "url", ...errorUtil.errToObj(message) });
  }
  emoji(message) {
    return this._addCheck({ kind: "emoji", ...errorUtil.errToObj(message) });
  }
  uuid(message) {
    return this._addCheck({ kind: "uuid", ...errorUtil.errToObj(message) });
  }
  nanoid(message) {
    return this._addCheck({ kind: "nanoid", ...errorUtil.errToObj(message) });
  }
  cuid(message) {
    return this._addCheck({ kind: "cuid", ...errorUtil.errToObj(message) });
  }
  cuid2(message) {
    return this._addCheck({ kind: "cuid2", ...errorUtil.errToObj(message) });
  }
  ulid(message) {
    return this._addCheck({ kind: "ulid", ...errorUtil.errToObj(message) });
  }
  base64(message) {
    return this._addCheck({ kind: "base64", ...errorUtil.errToObj(message) });
  }
  base64url(message) {
    return this._addCheck({
      kind: "base64url",
      ...errorUtil.errToObj(message)
    });
  }
  jwt(options) {
    return this._addCheck({ kind: "jwt", ...errorUtil.errToObj(options) });
  }
  ip(options) {
    return this._addCheck({ kind: "ip", ...errorUtil.errToObj(options) });
  }
  cidr(options) {
    return this._addCheck({ kind: "cidr", ...errorUtil.errToObj(options) });
  }
  datetime(options) {
    if (typeof options === "string") {
      return this._addCheck({
        kind: "datetime",
        precision: null,
        offset: false,
        local: false,
        message: options
      });
    }
    return this._addCheck({
      kind: "datetime",
      precision: typeof options?.precision === "undefined" ? null : options?.precision,
      offset: options?.offset ?? false,
      local: options?.local ?? false,
      ...errorUtil.errToObj(options?.message)
    });
  }
  date(message) {
    return this._addCheck({ kind: "date", message });
  }
  time(options) {
    if (typeof options === "string") {
      return this._addCheck({
        kind: "time",
        precision: null,
        message: options
      });
    }
    return this._addCheck({
      kind: "time",
      precision: typeof options?.precision === "undefined" ? null : options?.precision,
      ...errorUtil.errToObj(options?.message)
    });
  }
  duration(message) {
    return this._addCheck({ kind: "duration", ...errorUtil.errToObj(message) });
  }
  regex(regex, message) {
    return this._addCheck({
      kind: "regex",
      regex,
      ...errorUtil.errToObj(message)
    });
  }
  includes(value, options) {
    return this._addCheck({
      kind: "includes",
      value,
      position: options?.position,
      ...errorUtil.errToObj(options?.message)
    });
  }
  startsWith(value, message) {
    return this._addCheck({
      kind: "startsWith",
      value,
      ...errorUtil.errToObj(message)
    });
  }
  endsWith(value, message) {
    return this._addCheck({
      kind: "endsWith",
      value,
      ...errorUtil.errToObj(message)
    });
  }
  min(minLength, message) {
    return this._addCheck({
      kind: "min",
      value: minLength,
      ...errorUtil.errToObj(message)
    });
  }
  max(maxLength, message) {
    return this._addCheck({
      kind: "max",
      value: maxLength,
      ...errorUtil.errToObj(message)
    });
  }
  length(len, message) {
    return this._addCheck({
      kind: "length",
      value: len,
      ...errorUtil.errToObj(message)
    });
  }
  /**
   * Equivalent to `.min(1)`
   */
  nonempty(message) {
    return this.min(1, errorUtil.errToObj(message));
  }
  trim() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "trim" }]
    });
  }
  toLowerCase() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "toLowerCase" }]
    });
  }
  toUpperCase() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "toUpperCase" }]
    });
  }
  get isDatetime() {
    return !!this._def.checks.find((ch) => ch.kind === "datetime");
  }
  get isDate() {
    return !!this._def.checks.find((ch) => ch.kind === "date");
  }
  get isTime() {
    return !!this._def.checks.find((ch) => ch.kind === "time");
  }
  get isDuration() {
    return !!this._def.checks.find((ch) => ch.kind === "duration");
  }
  get isEmail() {
    return !!this._def.checks.find((ch) => ch.kind === "email");
  }
  get isURL() {
    return !!this._def.checks.find((ch) => ch.kind === "url");
  }
  get isEmoji() {
    return !!this._def.checks.find((ch) => ch.kind === "emoji");
  }
  get isUUID() {
    return !!this._def.checks.find((ch) => ch.kind === "uuid");
  }
  get isNANOID() {
    return !!this._def.checks.find((ch) => ch.kind === "nanoid");
  }
  get isCUID() {
    return !!this._def.checks.find((ch) => ch.kind === "cuid");
  }
  get isCUID2() {
    return !!this._def.checks.find((ch) => ch.kind === "cuid2");
  }
  get isULID() {
    return !!this._def.checks.find((ch) => ch.kind === "ulid");
  }
  get isIP() {
    return !!this._def.checks.find((ch) => ch.kind === "ip");
  }
  get isCIDR() {
    return !!this._def.checks.find((ch) => ch.kind === "cidr");
  }
  get isBase64() {
    return !!this._def.checks.find((ch) => ch.kind === "base64");
  }
  get isBase64url() {
    return !!this._def.checks.find((ch) => ch.kind === "base64url");
  }
  get minLength() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxLength() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
};
ZodString.create = (params) => {
  return new ZodString({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodString,
    coerce: params?.coerce ?? false,
    ...processCreateParams(params)
  });
};
function floatSafeRemainder(val, step) {
  const valDecCount = (val.toString().split(".")[1] || "").length;
  const stepDecCount = (step.toString().split(".")[1] || "").length;
  const decCount = valDecCount > stepDecCount ? valDecCount : stepDecCount;
  const valInt = Number.parseInt(val.toFixed(decCount).replace(".", ""));
  const stepInt = Number.parseInt(step.toFixed(decCount).replace(".", ""));
  return valInt % stepInt / 10 ** decCount;
}
var ZodNumber = class _ZodNumber extends ZodType {
  constructor() {
    super(...arguments);
    this.min = this.gte;
    this.max = this.lte;
    this.step = this.multipleOf;
  }
  _parse(input) {
    if (this._def.coerce) {
      input.data = Number(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.number) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.number,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    let ctx = void 0;
    const status = new ParseStatus();
    for (const check of this._def.checks) {
      if (check.kind === "int") {
        if (!util.isInteger(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_type,
            expected: "integer",
            received: "float",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "min") {
        const tooSmall = check.inclusive ? input.data < check.value : input.data <= check.value;
        if (tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            minimum: check.value,
            type: "number",
            inclusive: check.inclusive,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        const tooBig = check.inclusive ? input.data > check.value : input.data >= check.value;
        if (tooBig) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            maximum: check.value,
            type: "number",
            inclusive: check.inclusive,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "multipleOf") {
        if (floatSafeRemainder(input.data, check.value) !== 0) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_multiple_of,
            multipleOf: check.value,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "finite") {
        if (!Number.isFinite(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_finite,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  gte(value, message) {
    return this.setLimit("min", value, true, errorUtil.toString(message));
  }
  gt(value, message) {
    return this.setLimit("min", value, false, errorUtil.toString(message));
  }
  lte(value, message) {
    return this.setLimit("max", value, true, errorUtil.toString(message));
  }
  lt(value, message) {
    return this.setLimit("max", value, false, errorUtil.toString(message));
  }
  setLimit(kind, value, inclusive, message) {
    return new _ZodNumber({
      ...this._def,
      checks: [
        ...this._def.checks,
        {
          kind,
          value,
          inclusive,
          message: errorUtil.toString(message)
        }
      ]
    });
  }
  _addCheck(check) {
    return new _ZodNumber({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  int(message) {
    return this._addCheck({
      kind: "int",
      message: errorUtil.toString(message)
    });
  }
  positive(message) {
    return this._addCheck({
      kind: "min",
      value: 0,
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  negative(message) {
    return this._addCheck({
      kind: "max",
      value: 0,
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  nonpositive(message) {
    return this._addCheck({
      kind: "max",
      value: 0,
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  nonnegative(message) {
    return this._addCheck({
      kind: "min",
      value: 0,
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  multipleOf(value, message) {
    return this._addCheck({
      kind: "multipleOf",
      value,
      message: errorUtil.toString(message)
    });
  }
  finite(message) {
    return this._addCheck({
      kind: "finite",
      message: errorUtil.toString(message)
    });
  }
  safe(message) {
    return this._addCheck({
      kind: "min",
      inclusive: true,
      value: Number.MIN_SAFE_INTEGER,
      message: errorUtil.toString(message)
    })._addCheck({
      kind: "max",
      inclusive: true,
      value: Number.MAX_SAFE_INTEGER,
      message: errorUtil.toString(message)
    });
  }
  get minValue() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxValue() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
  get isInt() {
    return !!this._def.checks.find((ch) => ch.kind === "int" || ch.kind === "multipleOf" && util.isInteger(ch.value));
  }
  get isFinite() {
    let max = null;
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "finite" || ch.kind === "int" || ch.kind === "multipleOf") {
        return true;
      } else if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      } else if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return Number.isFinite(min) && Number.isFinite(max);
  }
};
ZodNumber.create = (params) => {
  return new ZodNumber({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodNumber,
    coerce: params?.coerce || false,
    ...processCreateParams(params)
  });
};
var ZodBigInt = class _ZodBigInt extends ZodType {
  constructor() {
    super(...arguments);
    this.min = this.gte;
    this.max = this.lte;
  }
  _parse(input) {
    if (this._def.coerce) {
      try {
        input.data = BigInt(input.data);
      } catch {
        return this._getInvalidInput(input);
      }
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.bigint) {
      return this._getInvalidInput(input);
    }
    let ctx = void 0;
    const status = new ParseStatus();
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        const tooSmall = check.inclusive ? input.data < check.value : input.data <= check.value;
        if (tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            type: "bigint",
            minimum: check.value,
            inclusive: check.inclusive,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        const tooBig = check.inclusive ? input.data > check.value : input.data >= check.value;
        if (tooBig) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            type: "bigint",
            maximum: check.value,
            inclusive: check.inclusive,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "multipleOf") {
        if (input.data % check.value !== BigInt(0)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_multiple_of,
            multipleOf: check.value,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  _getInvalidInput(input) {
    const ctx = this._getOrReturnCtx(input);
    addIssueToContext(ctx, {
      code: ZodIssueCode.invalid_type,
      expected: ZodParsedType.bigint,
      received: ctx.parsedType
    });
    return INVALID;
  }
  gte(value, message) {
    return this.setLimit("min", value, true, errorUtil.toString(message));
  }
  gt(value, message) {
    return this.setLimit("min", value, false, errorUtil.toString(message));
  }
  lte(value, message) {
    return this.setLimit("max", value, true, errorUtil.toString(message));
  }
  lt(value, message) {
    return this.setLimit("max", value, false, errorUtil.toString(message));
  }
  setLimit(kind, value, inclusive, message) {
    return new _ZodBigInt({
      ...this._def,
      checks: [
        ...this._def.checks,
        {
          kind,
          value,
          inclusive,
          message: errorUtil.toString(message)
        }
      ]
    });
  }
  _addCheck(check) {
    return new _ZodBigInt({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  positive(message) {
    return this._addCheck({
      kind: "min",
      value: BigInt(0),
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  negative(message) {
    return this._addCheck({
      kind: "max",
      value: BigInt(0),
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  nonpositive(message) {
    return this._addCheck({
      kind: "max",
      value: BigInt(0),
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  nonnegative(message) {
    return this._addCheck({
      kind: "min",
      value: BigInt(0),
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  multipleOf(value, message) {
    return this._addCheck({
      kind: "multipleOf",
      value,
      message: errorUtil.toString(message)
    });
  }
  get minValue() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxValue() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
};
ZodBigInt.create = (params) => {
  return new ZodBigInt({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodBigInt,
    coerce: params?.coerce ?? false,
    ...processCreateParams(params)
  });
};
var ZodBoolean = class extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = Boolean(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.boolean) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.boolean,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodBoolean.create = (params) => {
  return new ZodBoolean({
    typeName: ZodFirstPartyTypeKind.ZodBoolean,
    coerce: params?.coerce || false,
    ...processCreateParams(params)
  });
};
var ZodDate = class _ZodDate extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = new Date(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.date) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.date,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    if (Number.isNaN(input.data.getTime())) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_date
      });
      return INVALID;
    }
    const status = new ParseStatus();
    let ctx = void 0;
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        if (input.data.getTime() < check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            message: check.message,
            inclusive: true,
            exact: false,
            minimum: check.value,
            type: "date"
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        if (input.data.getTime() > check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            message: check.message,
            inclusive: true,
            exact: false,
            maximum: check.value,
            type: "date"
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return {
      status: status.value,
      value: new Date(input.data.getTime())
    };
  }
  _addCheck(check) {
    return new _ZodDate({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  min(minDate, message) {
    return this._addCheck({
      kind: "min",
      value: minDate.getTime(),
      message: errorUtil.toString(message)
    });
  }
  max(maxDate, message) {
    return this._addCheck({
      kind: "max",
      value: maxDate.getTime(),
      message: errorUtil.toString(message)
    });
  }
  get minDate() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min != null ? new Date(min) : null;
  }
  get maxDate() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max != null ? new Date(max) : null;
  }
};
ZodDate.create = (params) => {
  return new ZodDate({
    checks: [],
    coerce: params?.coerce || false,
    typeName: ZodFirstPartyTypeKind.ZodDate,
    ...processCreateParams(params)
  });
};
var ZodSymbol = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.symbol) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.symbol,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodSymbol.create = (params) => {
  return new ZodSymbol({
    typeName: ZodFirstPartyTypeKind.ZodSymbol,
    ...processCreateParams(params)
  });
};
var ZodUndefined = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.undefined) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.undefined,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodUndefined.create = (params) => {
  return new ZodUndefined({
    typeName: ZodFirstPartyTypeKind.ZodUndefined,
    ...processCreateParams(params)
  });
};
var ZodNull = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.null) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.null,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodNull.create = (params) => {
  return new ZodNull({
    typeName: ZodFirstPartyTypeKind.ZodNull,
    ...processCreateParams(params)
  });
};
var ZodAny = class extends ZodType {
  constructor() {
    super(...arguments);
    this._any = true;
  }
  _parse(input) {
    return OK(input.data);
  }
};
ZodAny.create = (params) => {
  return new ZodAny({
    typeName: ZodFirstPartyTypeKind.ZodAny,
    ...processCreateParams(params)
  });
};
var ZodUnknown = class extends ZodType {
  constructor() {
    super(...arguments);
    this._unknown = true;
  }
  _parse(input) {
    return OK(input.data);
  }
};
ZodUnknown.create = (params) => {
  return new ZodUnknown({
    typeName: ZodFirstPartyTypeKind.ZodUnknown,
    ...processCreateParams(params)
  });
};
var ZodNever = class extends ZodType {
  _parse(input) {
    const ctx = this._getOrReturnCtx(input);
    addIssueToContext(ctx, {
      code: ZodIssueCode.invalid_type,
      expected: ZodParsedType.never,
      received: ctx.parsedType
    });
    return INVALID;
  }
};
ZodNever.create = (params) => {
  return new ZodNever({
    typeName: ZodFirstPartyTypeKind.ZodNever,
    ...processCreateParams(params)
  });
};
var ZodVoid = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.undefined) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.void,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodVoid.create = (params) => {
  return new ZodVoid({
    typeName: ZodFirstPartyTypeKind.ZodVoid,
    ...processCreateParams(params)
  });
};
var ZodArray = class _ZodArray extends ZodType {
  _parse(input) {
    const { ctx, status } = this._processInputParams(input);
    const def = this._def;
    if (ctx.parsedType !== ZodParsedType.array) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.array,
        received: ctx.parsedType
      });
      return INVALID;
    }
    if (def.exactLength !== null) {
      const tooBig = ctx.data.length > def.exactLength.value;
      const tooSmall = ctx.data.length < def.exactLength.value;
      if (tooBig || tooSmall) {
        addIssueToContext(ctx, {
          code: tooBig ? ZodIssueCode.too_big : ZodIssueCode.too_small,
          minimum: tooSmall ? def.exactLength.value : void 0,
          maximum: tooBig ? def.exactLength.value : void 0,
          type: "array",
          inclusive: true,
          exact: true,
          message: def.exactLength.message
        });
        status.dirty();
      }
    }
    if (def.minLength !== null) {
      if (ctx.data.length < def.minLength.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_small,
          minimum: def.minLength.value,
          type: "array",
          inclusive: true,
          exact: false,
          message: def.minLength.message
        });
        status.dirty();
      }
    }
    if (def.maxLength !== null) {
      if (ctx.data.length > def.maxLength.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_big,
          maximum: def.maxLength.value,
          type: "array",
          inclusive: true,
          exact: false,
          message: def.maxLength.message
        });
        status.dirty();
      }
    }
    if (ctx.common.async) {
      return Promise.all([...ctx.data].map((item, i) => {
        return def.type._parseAsync(new ParseInputLazyPath(ctx, item, ctx.path, i));
      })).then((result2) => {
        return ParseStatus.mergeArray(status, result2);
      });
    }
    const result = [...ctx.data].map((item, i) => {
      return def.type._parseSync(new ParseInputLazyPath(ctx, item, ctx.path, i));
    });
    return ParseStatus.mergeArray(status, result);
  }
  get element() {
    return this._def.type;
  }
  min(minLength, message) {
    return new _ZodArray({
      ...this._def,
      minLength: { value: minLength, message: errorUtil.toString(message) }
    });
  }
  max(maxLength, message) {
    return new _ZodArray({
      ...this._def,
      maxLength: { value: maxLength, message: errorUtil.toString(message) }
    });
  }
  length(len, message) {
    return new _ZodArray({
      ...this._def,
      exactLength: { value: len, message: errorUtil.toString(message) }
    });
  }
  nonempty(message) {
    return this.min(1, message);
  }
};
ZodArray.create = (schema, params) => {
  return new ZodArray({
    type: schema,
    minLength: null,
    maxLength: null,
    exactLength: null,
    typeName: ZodFirstPartyTypeKind.ZodArray,
    ...processCreateParams(params)
  });
};
function deepPartialify(schema) {
  if (schema instanceof ZodObject) {
    const newShape = {};
    for (const key in schema.shape) {
      const fieldSchema = schema.shape[key];
      newShape[key] = ZodOptional.create(deepPartialify(fieldSchema));
    }
    return new ZodObject({
      ...schema._def,
      shape: () => newShape
    });
  } else if (schema instanceof ZodArray) {
    return new ZodArray({
      ...schema._def,
      type: deepPartialify(schema.element)
    });
  } else if (schema instanceof ZodOptional) {
    return ZodOptional.create(deepPartialify(schema.unwrap()));
  } else if (schema instanceof ZodNullable) {
    return ZodNullable.create(deepPartialify(schema.unwrap()));
  } else if (schema instanceof ZodTuple) {
    return ZodTuple.create(schema.items.map((item) => deepPartialify(item)));
  } else {
    return schema;
  }
}
var ZodObject = class _ZodObject extends ZodType {
  constructor() {
    super(...arguments);
    this._cached = null;
    this.nonstrict = this.passthrough;
    this.augment = this.extend;
  }
  _getCached() {
    if (this._cached !== null)
      return this._cached;
    const shape = this._def.shape();
    const keys = util.objectKeys(shape);
    this._cached = { shape, keys };
    return this._cached;
  }
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.object) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    const { status, ctx } = this._processInputParams(input);
    const { shape, keys: shapeKeys } = this._getCached();
    const extraKeys = [];
    if (!(this._def.catchall instanceof ZodNever && this._def.unknownKeys === "strip")) {
      for (const key in ctx.data) {
        if (!shapeKeys.includes(key)) {
          extraKeys.push(key);
        }
      }
    }
    const pairs = [];
    for (const key of shapeKeys) {
      const keyValidator = shape[key];
      const value = ctx.data[key];
      pairs.push({
        key: { status: "valid", value: key },
        value: keyValidator._parse(new ParseInputLazyPath(ctx, value, ctx.path, key)),
        alwaysSet: key in ctx.data
      });
    }
    if (this._def.catchall instanceof ZodNever) {
      const unknownKeys = this._def.unknownKeys;
      if (unknownKeys === "passthrough") {
        for (const key of extraKeys) {
          pairs.push({
            key: { status: "valid", value: key },
            value: { status: "valid", value: ctx.data[key] }
          });
        }
      } else if (unknownKeys === "strict") {
        if (extraKeys.length > 0) {
          addIssueToContext(ctx, {
            code: ZodIssueCode.unrecognized_keys,
            keys: extraKeys
          });
          status.dirty();
        }
      } else if (unknownKeys === "strip") {
      } else {
        throw new Error(`Internal ZodObject error: invalid unknownKeys value.`);
      }
    } else {
      const catchall = this._def.catchall;
      for (const key of extraKeys) {
        const value = ctx.data[key];
        pairs.push({
          key: { status: "valid", value: key },
          value: catchall._parse(
            new ParseInputLazyPath(ctx, value, ctx.path, key)
            //, ctx.child(key), value, getParsedType(value)
          ),
          alwaysSet: key in ctx.data
        });
      }
    }
    if (ctx.common.async) {
      return Promise.resolve().then(async () => {
        const syncPairs = [];
        for (const pair of pairs) {
          const key = await pair.key;
          const value = await pair.value;
          syncPairs.push({
            key,
            value,
            alwaysSet: pair.alwaysSet
          });
        }
        return syncPairs;
      }).then((syncPairs) => {
        return ParseStatus.mergeObjectSync(status, syncPairs);
      });
    } else {
      return ParseStatus.mergeObjectSync(status, pairs);
    }
  }
  get shape() {
    return this._def.shape();
  }
  strict(message) {
    errorUtil.errToObj;
    return new _ZodObject({
      ...this._def,
      unknownKeys: "strict",
      ...message !== void 0 ? {
        errorMap: (issue, ctx) => {
          const defaultError = this._def.errorMap?.(issue, ctx).message ?? ctx.defaultError;
          if (issue.code === "unrecognized_keys")
            return {
              message: errorUtil.errToObj(message).message ?? defaultError
            };
          return {
            message: defaultError
          };
        }
      } : {}
    });
  }
  strip() {
    return new _ZodObject({
      ...this._def,
      unknownKeys: "strip"
    });
  }
  passthrough() {
    return new _ZodObject({
      ...this._def,
      unknownKeys: "passthrough"
    });
  }
  // const AugmentFactory =
  //   <Def extends ZodObjectDef>(def: Def) =>
  //   <Augmentation extends ZodRawShape>(
  //     augmentation: Augmentation
  //   ): ZodObject<
  //     extendShape<ReturnType<Def["shape"]>, Augmentation>,
  //     Def["unknownKeys"],
  //     Def["catchall"]
  //   > => {
  //     return new ZodObject({
  //       ...def,
  //       shape: () => ({
  //         ...def.shape(),
  //         ...augmentation,
  //       }),
  //     }) as any;
  //   };
  extend(augmentation) {
    return new _ZodObject({
      ...this._def,
      shape: () => ({
        ...this._def.shape(),
        ...augmentation
      })
    });
  }
  /**
   * Prior to zod@1.0.12 there was a bug in the
   * inferred type of merged objects. Please
   * upgrade if you are experiencing issues.
   */
  merge(merging) {
    const merged = new _ZodObject({
      unknownKeys: merging._def.unknownKeys,
      catchall: merging._def.catchall,
      shape: () => ({
        ...this._def.shape(),
        ...merging._def.shape()
      }),
      typeName: ZodFirstPartyTypeKind.ZodObject
    });
    return merged;
  }
  // merge<
  //   Incoming extends AnyZodObject,
  //   Augmentation extends Incoming["shape"],
  //   NewOutput extends {
  //     [k in keyof Augmentation | keyof Output]: k extends keyof Augmentation
  //       ? Augmentation[k]["_output"]
  //       : k extends keyof Output
  //       ? Output[k]
  //       : never;
  //   },
  //   NewInput extends {
  //     [k in keyof Augmentation | keyof Input]: k extends keyof Augmentation
  //       ? Augmentation[k]["_input"]
  //       : k extends keyof Input
  //       ? Input[k]
  //       : never;
  //   }
  // >(
  //   merging: Incoming
  // ): ZodObject<
  //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
  //   Incoming["_def"]["unknownKeys"],
  //   Incoming["_def"]["catchall"],
  //   NewOutput,
  //   NewInput
  // > {
  //   const merged: any = new ZodObject({
  //     unknownKeys: merging._def.unknownKeys,
  //     catchall: merging._def.catchall,
  //     shape: () =>
  //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
  //     typeName: ZodFirstPartyTypeKind.ZodObject,
  //   }) as any;
  //   return merged;
  // }
  setKey(key, schema) {
    return this.augment({ [key]: schema });
  }
  // merge<Incoming extends AnyZodObject>(
  //   merging: Incoming
  // ): //ZodObject<T & Incoming["_shape"], UnknownKeys, Catchall> = (merging) => {
  // ZodObject<
  //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
  //   Incoming["_def"]["unknownKeys"],
  //   Incoming["_def"]["catchall"]
  // > {
  //   // const mergedShape = objectUtil.mergeShapes(
  //   //   this._def.shape(),
  //   //   merging._def.shape()
  //   // );
  //   const merged: any = new ZodObject({
  //     unknownKeys: merging._def.unknownKeys,
  //     catchall: merging._def.catchall,
  //     shape: () =>
  //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
  //     typeName: ZodFirstPartyTypeKind.ZodObject,
  //   }) as any;
  //   return merged;
  // }
  catchall(index) {
    return new _ZodObject({
      ...this._def,
      catchall: index
    });
  }
  pick(mask) {
    const shape = {};
    for (const key of util.objectKeys(mask)) {
      if (mask[key] && this.shape[key]) {
        shape[key] = this.shape[key];
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => shape
    });
  }
  omit(mask) {
    const shape = {};
    for (const key of util.objectKeys(this.shape)) {
      if (!mask[key]) {
        shape[key] = this.shape[key];
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => shape
    });
  }
  /**
   * @deprecated
   */
  deepPartial() {
    return deepPartialify(this);
  }
  partial(mask) {
    const newShape = {};
    for (const key of util.objectKeys(this.shape)) {
      const fieldSchema = this.shape[key];
      if (mask && !mask[key]) {
        newShape[key] = fieldSchema;
      } else {
        newShape[key] = fieldSchema.optional();
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => newShape
    });
  }
  required(mask) {
    const newShape = {};
    for (const key of util.objectKeys(this.shape)) {
      if (mask && !mask[key]) {
        newShape[key] = this.shape[key];
      } else {
        const fieldSchema = this.shape[key];
        let newField = fieldSchema;
        while (newField instanceof ZodOptional) {
          newField = newField._def.innerType;
        }
        newShape[key] = newField;
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => newShape
    });
  }
  keyof() {
    return createZodEnum(util.objectKeys(this.shape));
  }
};
ZodObject.create = (shape, params) => {
  return new ZodObject({
    shape: () => shape,
    unknownKeys: "strip",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
ZodObject.strictCreate = (shape, params) => {
  return new ZodObject({
    shape: () => shape,
    unknownKeys: "strict",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
ZodObject.lazycreate = (shape, params) => {
  return new ZodObject({
    shape,
    unknownKeys: "strip",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
var ZodUnion = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const options = this._def.options;
    function handleResults(results) {
      for (const result of results) {
        if (result.result.status === "valid") {
          return result.result;
        }
      }
      for (const result of results) {
        if (result.result.status === "dirty") {
          ctx.common.issues.push(...result.ctx.common.issues);
          return result.result;
        }
      }
      const unionErrors = results.map((result) => new ZodError(result.ctx.common.issues));
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union,
        unionErrors
      });
      return INVALID;
    }
    if (ctx.common.async) {
      return Promise.all(options.map(async (option) => {
        const childCtx = {
          ...ctx,
          common: {
            ...ctx.common,
            issues: []
          },
          parent: null
        };
        return {
          result: await option._parseAsync({
            data: ctx.data,
            path: ctx.path,
            parent: childCtx
          }),
          ctx: childCtx
        };
      })).then(handleResults);
    } else {
      let dirty = void 0;
      const issues = [];
      for (const option of options) {
        const childCtx = {
          ...ctx,
          common: {
            ...ctx.common,
            issues: []
          },
          parent: null
        };
        const result = option._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: childCtx
        });
        if (result.status === "valid") {
          return result;
        } else if (result.status === "dirty" && !dirty) {
          dirty = { result, ctx: childCtx };
        }
        if (childCtx.common.issues.length) {
          issues.push(childCtx.common.issues);
        }
      }
      if (dirty) {
        ctx.common.issues.push(...dirty.ctx.common.issues);
        return dirty.result;
      }
      const unionErrors = issues.map((issues2) => new ZodError(issues2));
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union,
        unionErrors
      });
      return INVALID;
    }
  }
  get options() {
    return this._def.options;
  }
};
ZodUnion.create = (types, params) => {
  return new ZodUnion({
    options: types,
    typeName: ZodFirstPartyTypeKind.ZodUnion,
    ...processCreateParams(params)
  });
};
var getDiscriminator = (type) => {
  if (type instanceof ZodLazy) {
    return getDiscriminator(type.schema);
  } else if (type instanceof ZodEffects) {
    return getDiscriminator(type.innerType());
  } else if (type instanceof ZodLiteral) {
    return [type.value];
  } else if (type instanceof ZodEnum) {
    return type.options;
  } else if (type instanceof ZodNativeEnum) {
    return util.objectValues(type.enum);
  } else if (type instanceof ZodDefault) {
    return getDiscriminator(type._def.innerType);
  } else if (type instanceof ZodUndefined) {
    return [void 0];
  } else if (type instanceof ZodNull) {
    return [null];
  } else if (type instanceof ZodOptional) {
    return [void 0, ...getDiscriminator(type.unwrap())];
  } else if (type instanceof ZodNullable) {
    return [null, ...getDiscriminator(type.unwrap())];
  } else if (type instanceof ZodBranded) {
    return getDiscriminator(type.unwrap());
  } else if (type instanceof ZodReadonly) {
    return getDiscriminator(type.unwrap());
  } else if (type instanceof ZodCatch) {
    return getDiscriminator(type._def.innerType);
  } else {
    return [];
  }
};
var ZodDiscriminatedUnion = class _ZodDiscriminatedUnion extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.object) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const discriminator = this.discriminator;
    const discriminatorValue = ctx.data[discriminator];
    const option = this.optionsMap.get(discriminatorValue);
    if (!option) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union_discriminator,
        options: Array.from(this.optionsMap.keys()),
        path: [discriminator]
      });
      return INVALID;
    }
    if (ctx.common.async) {
      return option._parseAsync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
    } else {
      return option._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
    }
  }
  get discriminator() {
    return this._def.discriminator;
  }
  get options() {
    return this._def.options;
  }
  get optionsMap() {
    return this._def.optionsMap;
  }
  /**
   * The constructor of the discriminated union schema. Its behaviour is very similar to that of the normal z.union() constructor.
   * However, it only allows a union of objects, all of which need to share a discriminator property. This property must
   * have a different value for each object in the union.
   * @param discriminator the name of the discriminator property
   * @param types an array of object schemas
   * @param params
   */
  static create(discriminator, options, params) {
    const optionsMap = /* @__PURE__ */ new Map();
    for (const type of options) {
      const discriminatorValues = getDiscriminator(type.shape[discriminator]);
      if (!discriminatorValues.length) {
        throw new Error(`A discriminator value for key \`${discriminator}\` could not be extracted from all schema options`);
      }
      for (const value of discriminatorValues) {
        if (optionsMap.has(value)) {
          throw new Error(`Discriminator property ${String(discriminator)} has duplicate value ${String(value)}`);
        }
        optionsMap.set(value, type);
      }
    }
    return new _ZodDiscriminatedUnion({
      typeName: ZodFirstPartyTypeKind.ZodDiscriminatedUnion,
      discriminator,
      options,
      optionsMap,
      ...processCreateParams(params)
    });
  }
};
function mergeValues(a, b) {
  const aType = getParsedType(a);
  const bType = getParsedType(b);
  if (a === b) {
    return { valid: true, data: a };
  } else if (aType === ZodParsedType.object && bType === ZodParsedType.object) {
    const bKeys = util.objectKeys(b);
    const sharedKeys = util.objectKeys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    for (const key of sharedKeys) {
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return { valid: false };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  } else if (aType === ZodParsedType.array && bType === ZodParsedType.array) {
    if (a.length !== b.length) {
      return { valid: false };
    }
    const newArray = [];
    for (let index = 0; index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return { valid: false };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  } else if (aType === ZodParsedType.date && bType === ZodParsedType.date && +a === +b) {
    return { valid: true, data: a };
  } else {
    return { valid: false };
  }
}
var ZodIntersection = class extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    const handleParsed = (parsedLeft, parsedRight) => {
      if (isAborted(parsedLeft) || isAborted(parsedRight)) {
        return INVALID;
      }
      const merged = mergeValues(parsedLeft.value, parsedRight.value);
      if (!merged.valid) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.invalid_intersection_types
        });
        return INVALID;
      }
      if (isDirty(parsedLeft) || isDirty(parsedRight)) {
        status.dirty();
      }
      return { status: status.value, value: merged.data };
    };
    if (ctx.common.async) {
      return Promise.all([
        this._def.left._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        }),
        this._def.right._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        })
      ]).then(([left, right]) => handleParsed(left, right));
    } else {
      return handleParsed(this._def.left._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      }), this._def.right._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      }));
    }
  }
};
ZodIntersection.create = (left, right, params) => {
  return new ZodIntersection({
    left,
    right,
    typeName: ZodFirstPartyTypeKind.ZodIntersection,
    ...processCreateParams(params)
  });
};
var ZodTuple = class _ZodTuple extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.array) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.array,
        received: ctx.parsedType
      });
      return INVALID;
    }
    if (ctx.data.length < this._def.items.length) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.too_small,
        minimum: this._def.items.length,
        inclusive: true,
        exact: false,
        type: "array"
      });
      return INVALID;
    }
    const rest = this._def.rest;
    if (!rest && ctx.data.length > this._def.items.length) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.too_big,
        maximum: this._def.items.length,
        inclusive: true,
        exact: false,
        type: "array"
      });
      status.dirty();
    }
    const items = [...ctx.data].map((item, itemIndex) => {
      const schema = this._def.items[itemIndex] || this._def.rest;
      if (!schema)
        return null;
      return schema._parse(new ParseInputLazyPath(ctx, item, ctx.path, itemIndex));
    }).filter((x) => !!x);
    if (ctx.common.async) {
      return Promise.all(items).then((results) => {
        return ParseStatus.mergeArray(status, results);
      });
    } else {
      return ParseStatus.mergeArray(status, items);
    }
  }
  get items() {
    return this._def.items;
  }
  rest(rest) {
    return new _ZodTuple({
      ...this._def,
      rest
    });
  }
};
ZodTuple.create = (schemas, params) => {
  if (!Array.isArray(schemas)) {
    throw new Error("You must pass an array of schemas to z.tuple([ ... ])");
  }
  return new ZodTuple({
    items: schemas,
    typeName: ZodFirstPartyTypeKind.ZodTuple,
    rest: null,
    ...processCreateParams(params)
  });
};
var ZodRecord = class _ZodRecord extends ZodType {
  get keySchema() {
    return this._def.keyType;
  }
  get valueSchema() {
    return this._def.valueType;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.object) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const pairs = [];
    const keyType = this._def.keyType;
    const valueType = this._def.valueType;
    for (const key in ctx.data) {
      pairs.push({
        key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, key)),
        value: valueType._parse(new ParseInputLazyPath(ctx, ctx.data[key], ctx.path, key)),
        alwaysSet: key in ctx.data
      });
    }
    if (ctx.common.async) {
      return ParseStatus.mergeObjectAsync(status, pairs);
    } else {
      return ParseStatus.mergeObjectSync(status, pairs);
    }
  }
  get element() {
    return this._def.valueType;
  }
  static create(first, second, third) {
    if (second instanceof ZodType) {
      return new _ZodRecord({
        keyType: first,
        valueType: second,
        typeName: ZodFirstPartyTypeKind.ZodRecord,
        ...processCreateParams(third)
      });
    }
    return new _ZodRecord({
      keyType: ZodString.create(),
      valueType: first,
      typeName: ZodFirstPartyTypeKind.ZodRecord,
      ...processCreateParams(second)
    });
  }
};
var ZodMap = class extends ZodType {
  get keySchema() {
    return this._def.keyType;
  }
  get valueSchema() {
    return this._def.valueType;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.map) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.map,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const keyType = this._def.keyType;
    const valueType = this._def.valueType;
    const pairs = [...ctx.data.entries()].map(([key, value], index) => {
      return {
        key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, [index, "key"])),
        value: valueType._parse(new ParseInputLazyPath(ctx, value, ctx.path, [index, "value"]))
      };
    });
    if (ctx.common.async) {
      const finalMap = /* @__PURE__ */ new Map();
      return Promise.resolve().then(async () => {
        for (const pair of pairs) {
          const key = await pair.key;
          const value = await pair.value;
          if (key.status === "aborted" || value.status === "aborted") {
            return INVALID;
          }
          if (key.status === "dirty" || value.status === "dirty") {
            status.dirty();
          }
          finalMap.set(key.value, value.value);
        }
        return { status: status.value, value: finalMap };
      });
    } else {
      const finalMap = /* @__PURE__ */ new Map();
      for (const pair of pairs) {
        const key = pair.key;
        const value = pair.value;
        if (key.status === "aborted" || value.status === "aborted") {
          return INVALID;
        }
        if (key.status === "dirty" || value.status === "dirty") {
          status.dirty();
        }
        finalMap.set(key.value, value.value);
      }
      return { status: status.value, value: finalMap };
    }
  }
};
ZodMap.create = (keyType, valueType, params) => {
  return new ZodMap({
    valueType,
    keyType,
    typeName: ZodFirstPartyTypeKind.ZodMap,
    ...processCreateParams(params)
  });
};
var ZodSet = class _ZodSet extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.set) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.set,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const def = this._def;
    if (def.minSize !== null) {
      if (ctx.data.size < def.minSize.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_small,
          minimum: def.minSize.value,
          type: "set",
          inclusive: true,
          exact: false,
          message: def.minSize.message
        });
        status.dirty();
      }
    }
    if (def.maxSize !== null) {
      if (ctx.data.size > def.maxSize.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_big,
          maximum: def.maxSize.value,
          type: "set",
          inclusive: true,
          exact: false,
          message: def.maxSize.message
        });
        status.dirty();
      }
    }
    const valueType = this._def.valueType;
    function finalizeSet(elements2) {
      const parsedSet = /* @__PURE__ */ new Set();
      for (const element of elements2) {
        if (element.status === "aborted")
          return INVALID;
        if (element.status === "dirty")
          status.dirty();
        parsedSet.add(element.value);
      }
      return { status: status.value, value: parsedSet };
    }
    const elements = [...ctx.data.values()].map((item, i) => valueType._parse(new ParseInputLazyPath(ctx, item, ctx.path, i)));
    if (ctx.common.async) {
      return Promise.all(elements).then((elements2) => finalizeSet(elements2));
    } else {
      return finalizeSet(elements);
    }
  }
  min(minSize, message) {
    return new _ZodSet({
      ...this._def,
      minSize: { value: minSize, message: errorUtil.toString(message) }
    });
  }
  max(maxSize, message) {
    return new _ZodSet({
      ...this._def,
      maxSize: { value: maxSize, message: errorUtil.toString(message) }
    });
  }
  size(size, message) {
    return this.min(size, message).max(size, message);
  }
  nonempty(message) {
    return this.min(1, message);
  }
};
ZodSet.create = (valueType, params) => {
  return new ZodSet({
    valueType,
    minSize: null,
    maxSize: null,
    typeName: ZodFirstPartyTypeKind.ZodSet,
    ...processCreateParams(params)
  });
};
var ZodFunction = class _ZodFunction extends ZodType {
  constructor() {
    super(...arguments);
    this.validate = this.implement;
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.function) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.function,
        received: ctx.parsedType
      });
      return INVALID;
    }
    function makeArgsIssue(args, error) {
      return makeIssue({
        data: args,
        path: ctx.path,
        errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, getErrorMap(), en_default].filter((x) => !!x),
        issueData: {
          code: ZodIssueCode.invalid_arguments,
          argumentsError: error
        }
      });
    }
    function makeReturnsIssue(returns, error) {
      return makeIssue({
        data: returns,
        path: ctx.path,
        errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, getErrorMap(), en_default].filter((x) => !!x),
        issueData: {
          code: ZodIssueCode.invalid_return_type,
          returnTypeError: error
        }
      });
    }
    const params = { errorMap: ctx.common.contextualErrorMap };
    const fn = ctx.data;
    if (this._def.returns instanceof ZodPromise) {
      const me = this;
      return OK(async function(...args) {
        const error = new ZodError([]);
        const parsedArgs = await me._def.args.parseAsync(args, params).catch((e2) => {
          error.addIssue(makeArgsIssue(args, e2));
          throw error;
        });
        const result = await Reflect.apply(fn, this, parsedArgs);
        const parsedReturns = await me._def.returns._def.type.parseAsync(result, params).catch((e2) => {
          error.addIssue(makeReturnsIssue(result, e2));
          throw error;
        });
        return parsedReturns;
      });
    } else {
      const me = this;
      return OK(function(...args) {
        const parsedArgs = me._def.args.safeParse(args, params);
        if (!parsedArgs.success) {
          throw new ZodError([makeArgsIssue(args, parsedArgs.error)]);
        }
        const result = Reflect.apply(fn, this, parsedArgs.data);
        const parsedReturns = me._def.returns.safeParse(result, params);
        if (!parsedReturns.success) {
          throw new ZodError([makeReturnsIssue(result, parsedReturns.error)]);
        }
        return parsedReturns.data;
      });
    }
  }
  parameters() {
    return this._def.args;
  }
  returnType() {
    return this._def.returns;
  }
  args(...items) {
    return new _ZodFunction({
      ...this._def,
      args: ZodTuple.create(items).rest(ZodUnknown.create())
    });
  }
  returns(returnType) {
    return new _ZodFunction({
      ...this._def,
      returns: returnType
    });
  }
  implement(func) {
    const validatedFunc = this.parse(func);
    return validatedFunc;
  }
  strictImplement(func) {
    const validatedFunc = this.parse(func);
    return validatedFunc;
  }
  static create(args, returns, params) {
    return new _ZodFunction({
      args: args ? args : ZodTuple.create([]).rest(ZodUnknown.create()),
      returns: returns || ZodUnknown.create(),
      typeName: ZodFirstPartyTypeKind.ZodFunction,
      ...processCreateParams(params)
    });
  }
};
var ZodLazy = class extends ZodType {
  get schema() {
    return this._def.getter();
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const lazySchema = this._def.getter();
    return lazySchema._parse({ data: ctx.data, path: ctx.path, parent: ctx });
  }
};
ZodLazy.create = (getter, params) => {
  return new ZodLazy({
    getter,
    typeName: ZodFirstPartyTypeKind.ZodLazy,
    ...processCreateParams(params)
  });
};
var ZodLiteral = class extends ZodType {
  _parse(input) {
    if (input.data !== this._def.value) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_literal,
        expected: this._def.value
      });
      return INVALID;
    }
    return { status: "valid", value: input.data };
  }
  get value() {
    return this._def.value;
  }
};
ZodLiteral.create = (value, params) => {
  return new ZodLiteral({
    value,
    typeName: ZodFirstPartyTypeKind.ZodLiteral,
    ...processCreateParams(params)
  });
};
function createZodEnum(values, params) {
  return new ZodEnum({
    values,
    typeName: ZodFirstPartyTypeKind.ZodEnum,
    ...processCreateParams(params)
  });
}
var ZodEnum = class _ZodEnum extends ZodType {
  _parse(input) {
    if (typeof input.data !== "string") {
      const ctx = this._getOrReturnCtx(input);
      const expectedValues = this._def.values;
      addIssueToContext(ctx, {
        expected: util.joinValues(expectedValues),
        received: ctx.parsedType,
        code: ZodIssueCode.invalid_type
      });
      return INVALID;
    }
    if (!this._cache) {
      this._cache = new Set(this._def.values);
    }
    if (!this._cache.has(input.data)) {
      const ctx = this._getOrReturnCtx(input);
      const expectedValues = this._def.values;
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_enum_value,
        options: expectedValues
      });
      return INVALID;
    }
    return OK(input.data);
  }
  get options() {
    return this._def.values;
  }
  get enum() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  get Values() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  get Enum() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  extract(values, newDef = this._def) {
    return _ZodEnum.create(values, {
      ...this._def,
      ...newDef
    });
  }
  exclude(values, newDef = this._def) {
    return _ZodEnum.create(this.options.filter((opt) => !values.includes(opt)), {
      ...this._def,
      ...newDef
    });
  }
};
ZodEnum.create = createZodEnum;
var ZodNativeEnum = class extends ZodType {
  _parse(input) {
    const nativeEnumValues = util.getValidEnumValues(this._def.values);
    const ctx = this._getOrReturnCtx(input);
    if (ctx.parsedType !== ZodParsedType.string && ctx.parsedType !== ZodParsedType.number) {
      const expectedValues = util.objectValues(nativeEnumValues);
      addIssueToContext(ctx, {
        expected: util.joinValues(expectedValues),
        received: ctx.parsedType,
        code: ZodIssueCode.invalid_type
      });
      return INVALID;
    }
    if (!this._cache) {
      this._cache = new Set(util.getValidEnumValues(this._def.values));
    }
    if (!this._cache.has(input.data)) {
      const expectedValues = util.objectValues(nativeEnumValues);
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_enum_value,
        options: expectedValues
      });
      return INVALID;
    }
    return OK(input.data);
  }
  get enum() {
    return this._def.values;
  }
};
ZodNativeEnum.create = (values, params) => {
  return new ZodNativeEnum({
    values,
    typeName: ZodFirstPartyTypeKind.ZodNativeEnum,
    ...processCreateParams(params)
  });
};
var ZodPromise = class extends ZodType {
  unwrap() {
    return this._def.type;
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.promise && ctx.common.async === false) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.promise,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const promisified = ctx.parsedType === ZodParsedType.promise ? ctx.data : Promise.resolve(ctx.data);
    return OK(promisified.then((data) => {
      return this._def.type.parseAsync(data, {
        path: ctx.path,
        errorMap: ctx.common.contextualErrorMap
      });
    }));
  }
};
ZodPromise.create = (schema, params) => {
  return new ZodPromise({
    type: schema,
    typeName: ZodFirstPartyTypeKind.ZodPromise,
    ...processCreateParams(params)
  });
};
var ZodEffects = class extends ZodType {
  innerType() {
    return this._def.schema;
  }
  sourceType() {
    return this._def.schema._def.typeName === ZodFirstPartyTypeKind.ZodEffects ? this._def.schema.sourceType() : this._def.schema;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    const effect = this._def.effect || null;
    const checkCtx = {
      addIssue: (arg) => {
        addIssueToContext(ctx, arg);
        if (arg.fatal) {
          status.abort();
        } else {
          status.dirty();
        }
      },
      get path() {
        return ctx.path;
      }
    };
    checkCtx.addIssue = checkCtx.addIssue.bind(checkCtx);
    if (effect.type === "preprocess") {
      const processed = effect.transform(ctx.data, checkCtx);
      if (ctx.common.async) {
        return Promise.resolve(processed).then(async (processed2) => {
          if (status.value === "aborted")
            return INVALID;
          const result = await this._def.schema._parseAsync({
            data: processed2,
            path: ctx.path,
            parent: ctx
          });
          if (result.status === "aborted")
            return INVALID;
          if (result.status === "dirty")
            return DIRTY(result.value);
          if (status.value === "dirty")
            return DIRTY(result.value);
          return result;
        });
      } else {
        if (status.value === "aborted")
          return INVALID;
        const result = this._def.schema._parseSync({
          data: processed,
          path: ctx.path,
          parent: ctx
        });
        if (result.status === "aborted")
          return INVALID;
        if (result.status === "dirty")
          return DIRTY(result.value);
        if (status.value === "dirty")
          return DIRTY(result.value);
        return result;
      }
    }
    if (effect.type === "refinement") {
      const executeRefinement = (acc) => {
        const result = effect.refinement(acc, checkCtx);
        if (ctx.common.async) {
          return Promise.resolve(result);
        }
        if (result instanceof Promise) {
          throw new Error("Async refinement encountered during synchronous parse operation. Use .parseAsync instead.");
        }
        return acc;
      };
      if (ctx.common.async === false) {
        const inner = this._def.schema._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (inner.status === "aborted")
          return INVALID;
        if (inner.status === "dirty")
          status.dirty();
        executeRefinement(inner.value);
        return { status: status.value, value: inner.value };
      } else {
        return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((inner) => {
          if (inner.status === "aborted")
            return INVALID;
          if (inner.status === "dirty")
            status.dirty();
          return executeRefinement(inner.value).then(() => {
            return { status: status.value, value: inner.value };
          });
        });
      }
    }
    if (effect.type === "transform") {
      if (ctx.common.async === false) {
        const base = this._def.schema._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (!isValid(base))
          return INVALID;
        const result = effect.transform(base.value, checkCtx);
        if (result instanceof Promise) {
          throw new Error(`Asynchronous transform encountered during synchronous parse operation. Use .parseAsync instead.`);
        }
        return { status: status.value, value: result };
      } else {
        return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((base) => {
          if (!isValid(base))
            return INVALID;
          return Promise.resolve(effect.transform(base.value, checkCtx)).then((result) => ({
            status: status.value,
            value: result
          }));
        });
      }
    }
    util.assertNever(effect);
  }
};
ZodEffects.create = (schema, effect, params) => {
  return new ZodEffects({
    schema,
    typeName: ZodFirstPartyTypeKind.ZodEffects,
    effect,
    ...processCreateParams(params)
  });
};
ZodEffects.createWithPreprocess = (preprocess, schema, params) => {
  return new ZodEffects({
    schema,
    effect: { type: "preprocess", transform: preprocess },
    typeName: ZodFirstPartyTypeKind.ZodEffects,
    ...processCreateParams(params)
  });
};
var ZodOptional = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType === ZodParsedType.undefined) {
      return OK(void 0);
    }
    return this._def.innerType._parse(input);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodOptional.create = (type, params) => {
  return new ZodOptional({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodOptional,
    ...processCreateParams(params)
  });
};
var ZodNullable = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType === ZodParsedType.null) {
      return OK(null);
    }
    return this._def.innerType._parse(input);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodNullable.create = (type, params) => {
  return new ZodNullable({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodNullable,
    ...processCreateParams(params)
  });
};
var ZodDefault = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    let data = ctx.data;
    if (ctx.parsedType === ZodParsedType.undefined) {
      data = this._def.defaultValue();
    }
    return this._def.innerType._parse({
      data,
      path: ctx.path,
      parent: ctx
    });
  }
  removeDefault() {
    return this._def.innerType;
  }
};
ZodDefault.create = (type, params) => {
  return new ZodDefault({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodDefault,
    defaultValue: typeof params.default === "function" ? params.default : () => params.default,
    ...processCreateParams(params)
  });
};
var ZodCatch = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const newCtx = {
      ...ctx,
      common: {
        ...ctx.common,
        issues: []
      }
    };
    const result = this._def.innerType._parse({
      data: newCtx.data,
      path: newCtx.path,
      parent: {
        ...newCtx
      }
    });
    if (isAsync(result)) {
      return result.then((result2) => {
        return {
          status: "valid",
          value: result2.status === "valid" ? result2.value : this._def.catchValue({
            get error() {
              return new ZodError(newCtx.common.issues);
            },
            input: newCtx.data
          })
        };
      });
    } else {
      return {
        status: "valid",
        value: result.status === "valid" ? result.value : this._def.catchValue({
          get error() {
            return new ZodError(newCtx.common.issues);
          },
          input: newCtx.data
        })
      };
    }
  }
  removeCatch() {
    return this._def.innerType;
  }
};
ZodCatch.create = (type, params) => {
  return new ZodCatch({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodCatch,
    catchValue: typeof params.catch === "function" ? params.catch : () => params.catch,
    ...processCreateParams(params)
  });
};
var ZodNaN = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.nan) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.nan,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return { status: "valid", value: input.data };
  }
};
ZodNaN.create = (params) => {
  return new ZodNaN({
    typeName: ZodFirstPartyTypeKind.ZodNaN,
    ...processCreateParams(params)
  });
};
var BRAND = Symbol("zod_brand");
var ZodBranded = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const data = ctx.data;
    return this._def.type._parse({
      data,
      path: ctx.path,
      parent: ctx
    });
  }
  unwrap() {
    return this._def.type;
  }
};
var ZodPipeline = class _ZodPipeline extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.common.async) {
      const handleAsync = async () => {
        const inResult = await this._def.in._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (inResult.status === "aborted")
          return INVALID;
        if (inResult.status === "dirty") {
          status.dirty();
          return DIRTY(inResult.value);
        } else {
          return this._def.out._parseAsync({
            data: inResult.value,
            path: ctx.path,
            parent: ctx
          });
        }
      };
      return handleAsync();
    } else {
      const inResult = this._def.in._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
      if (inResult.status === "aborted")
        return INVALID;
      if (inResult.status === "dirty") {
        status.dirty();
        return {
          status: "dirty",
          value: inResult.value
        };
      } else {
        return this._def.out._parseSync({
          data: inResult.value,
          path: ctx.path,
          parent: ctx
        });
      }
    }
  }
  static create(a, b) {
    return new _ZodPipeline({
      in: a,
      out: b,
      typeName: ZodFirstPartyTypeKind.ZodPipeline
    });
  }
};
var ZodReadonly = class extends ZodType {
  _parse(input) {
    const result = this._def.innerType._parse(input);
    const freeze = (data) => {
      if (isValid(data)) {
        data.value = Object.freeze(data.value);
      }
      return data;
    };
    return isAsync(result) ? result.then((data) => freeze(data)) : freeze(result);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodReadonly.create = (type, params) => {
  return new ZodReadonly({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodReadonly,
    ...processCreateParams(params)
  });
};
function cleanParams(params, data) {
  const p = typeof params === "function" ? params(data) : typeof params === "string" ? { message: params } : params;
  const p2 = typeof p === "string" ? { message: p } : p;
  return p2;
}
function custom(check, _params = {}, fatal) {
  if (check)
    return ZodAny.create().superRefine((data, ctx) => {
      const r = check(data);
      if (r instanceof Promise) {
        return r.then((r2) => {
          if (!r2) {
            const params = cleanParams(_params, data);
            const _fatal = params.fatal ?? fatal ?? true;
            ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
          }
        });
      }
      if (!r) {
        const params = cleanParams(_params, data);
        const _fatal = params.fatal ?? fatal ?? true;
        ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
      }
      return;
    });
  return ZodAny.create();
}
var late = {
  object: ZodObject.lazycreate
};
var ZodFirstPartyTypeKind;
(function(ZodFirstPartyTypeKind2) {
  ZodFirstPartyTypeKind2["ZodString"] = "ZodString";
  ZodFirstPartyTypeKind2["ZodNumber"] = "ZodNumber";
  ZodFirstPartyTypeKind2["ZodNaN"] = "ZodNaN";
  ZodFirstPartyTypeKind2["ZodBigInt"] = "ZodBigInt";
  ZodFirstPartyTypeKind2["ZodBoolean"] = "ZodBoolean";
  ZodFirstPartyTypeKind2["ZodDate"] = "ZodDate";
  ZodFirstPartyTypeKind2["ZodSymbol"] = "ZodSymbol";
  ZodFirstPartyTypeKind2["ZodUndefined"] = "ZodUndefined";
  ZodFirstPartyTypeKind2["ZodNull"] = "ZodNull";
  ZodFirstPartyTypeKind2["ZodAny"] = "ZodAny";
  ZodFirstPartyTypeKind2["ZodUnknown"] = "ZodUnknown";
  ZodFirstPartyTypeKind2["ZodNever"] = "ZodNever";
  ZodFirstPartyTypeKind2["ZodVoid"] = "ZodVoid";
  ZodFirstPartyTypeKind2["ZodArray"] = "ZodArray";
  ZodFirstPartyTypeKind2["ZodObject"] = "ZodObject";
  ZodFirstPartyTypeKind2["ZodUnion"] = "ZodUnion";
  ZodFirstPartyTypeKind2["ZodDiscriminatedUnion"] = "ZodDiscriminatedUnion";
  ZodFirstPartyTypeKind2["ZodIntersection"] = "ZodIntersection";
  ZodFirstPartyTypeKind2["ZodTuple"] = "ZodTuple";
  ZodFirstPartyTypeKind2["ZodRecord"] = "ZodRecord";
  ZodFirstPartyTypeKind2["ZodMap"] = "ZodMap";
  ZodFirstPartyTypeKind2["ZodSet"] = "ZodSet";
  ZodFirstPartyTypeKind2["ZodFunction"] = "ZodFunction";
  ZodFirstPartyTypeKind2["ZodLazy"] = "ZodLazy";
  ZodFirstPartyTypeKind2["ZodLiteral"] = "ZodLiteral";
  ZodFirstPartyTypeKind2["ZodEnum"] = "ZodEnum";
  ZodFirstPartyTypeKind2["ZodEffects"] = "ZodEffects";
  ZodFirstPartyTypeKind2["ZodNativeEnum"] = "ZodNativeEnum";
  ZodFirstPartyTypeKind2["ZodOptional"] = "ZodOptional";
  ZodFirstPartyTypeKind2["ZodNullable"] = "ZodNullable";
  ZodFirstPartyTypeKind2["ZodDefault"] = "ZodDefault";
  ZodFirstPartyTypeKind2["ZodCatch"] = "ZodCatch";
  ZodFirstPartyTypeKind2["ZodPromise"] = "ZodPromise";
  ZodFirstPartyTypeKind2["ZodBranded"] = "ZodBranded";
  ZodFirstPartyTypeKind2["ZodPipeline"] = "ZodPipeline";
  ZodFirstPartyTypeKind2["ZodReadonly"] = "ZodReadonly";
})(ZodFirstPartyTypeKind || (ZodFirstPartyTypeKind = {}));
var instanceOfType = (cls, params = {
  message: `Input not instance of ${cls.name}`
}) => custom((data) => data instanceof cls, params);
var stringType = ZodString.create;
var numberType = ZodNumber.create;
var nanType = ZodNaN.create;
var bigIntType = ZodBigInt.create;
var booleanType = ZodBoolean.create;
var dateType = ZodDate.create;
var symbolType = ZodSymbol.create;
var undefinedType = ZodUndefined.create;
var nullType = ZodNull.create;
var anyType = ZodAny.create;
var unknownType = ZodUnknown.create;
var neverType = ZodNever.create;
var voidType = ZodVoid.create;
var arrayType = ZodArray.create;
var objectType = ZodObject.create;
var strictObjectType = ZodObject.strictCreate;
var unionType = ZodUnion.create;
var discriminatedUnionType = ZodDiscriminatedUnion.create;
var intersectionType = ZodIntersection.create;
var tupleType = ZodTuple.create;
var recordType = ZodRecord.create;
var mapType = ZodMap.create;
var setType = ZodSet.create;
var functionType = ZodFunction.create;
var lazyType = ZodLazy.create;
var literalType = ZodLiteral.create;
var enumType = ZodEnum.create;
var nativeEnumType = ZodNativeEnum.create;
var promiseType = ZodPromise.create;
var effectsType = ZodEffects.create;
var optionalType = ZodOptional.create;
var nullableType = ZodNullable.create;
var preprocessType = ZodEffects.createWithPreprocess;
var pipelineType = ZodPipeline.create;
var ostring = () => stringType().optional();
var onumber = () => numberType().optional();
var oboolean = () => booleanType().optional();
var coerce = {
  string: (arg) => ZodString.create({ ...arg, coerce: true }),
  number: (arg) => ZodNumber.create({ ...arg, coerce: true }),
  boolean: (arg) => ZodBoolean.create({
    ...arg,
    coerce: true
  }),
  bigint: (arg) => ZodBigInt.create({ ...arg, coerce: true }),
  date: (arg) => ZodDate.create({ ...arg, coerce: true })
};
var NEVER = INVALID;

// node_modules/@modelcontextprotocol/sdk/dist/esm/types.js
var LATEST_PROTOCOL_VERSION = "2025-06-18";
var SUPPORTED_PROTOCOL_VERSIONS = [
  LATEST_PROTOCOL_VERSION,
  "2025-03-26",
  "2024-11-05",
  "2024-10-07"
];
var JSONRPC_VERSION = "2.0";
var ProgressTokenSchema = external_exports.union([external_exports.string(), external_exports.number().int()]);
var CursorSchema = external_exports.string();
var RequestMetaSchema = external_exports.object({
  /**
   * If specified, the caller is requesting out-of-band progress notifications for this request (as represented by notifications/progress). The value of this parameter is an opaque token that will be attached to any subsequent notifications. The receiver is not obligated to provide these notifications.
   */
  progressToken: external_exports.optional(ProgressTokenSchema)
}).passthrough();
var BaseRequestParamsSchema = external_exports.object({
  _meta: external_exports.optional(RequestMetaSchema)
}).passthrough();
var RequestSchema = external_exports.object({
  method: external_exports.string(),
  params: external_exports.optional(BaseRequestParamsSchema)
});
var BaseNotificationParamsSchema = external_exports.object({
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: external_exports.optional(external_exports.object({}).passthrough())
}).passthrough();
var NotificationSchema = external_exports.object({
  method: external_exports.string(),
  params: external_exports.optional(BaseNotificationParamsSchema)
});
var ResultSchema = external_exports.object({
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: external_exports.optional(external_exports.object({}).passthrough())
}).passthrough();
var RequestIdSchema = external_exports.union([external_exports.string(), external_exports.number().int()]);
var JSONRPCRequestSchema = external_exports.object({
  jsonrpc: external_exports.literal(JSONRPC_VERSION),
  id: RequestIdSchema
}).merge(RequestSchema).strict();
var isJSONRPCRequest = (value) => JSONRPCRequestSchema.safeParse(value).success;
var JSONRPCNotificationSchema = external_exports.object({
  jsonrpc: external_exports.literal(JSONRPC_VERSION)
}).merge(NotificationSchema).strict();
var isJSONRPCNotification = (value) => JSONRPCNotificationSchema.safeParse(value).success;
var JSONRPCResponseSchema = external_exports.object({
  jsonrpc: external_exports.literal(JSONRPC_VERSION),
  id: RequestIdSchema,
  result: ResultSchema
}).strict();
var isJSONRPCResponse = (value) => JSONRPCResponseSchema.safeParse(value).success;
var ErrorCode;
(function(ErrorCode2) {
  ErrorCode2[ErrorCode2["ConnectionClosed"] = -32e3] = "ConnectionClosed";
  ErrorCode2[ErrorCode2["RequestTimeout"] = -32001] = "RequestTimeout";
  ErrorCode2[ErrorCode2["ParseError"] = -32700] = "ParseError";
  ErrorCode2[ErrorCode2["InvalidRequest"] = -32600] = "InvalidRequest";
  ErrorCode2[ErrorCode2["MethodNotFound"] = -32601] = "MethodNotFound";
  ErrorCode2[ErrorCode2["InvalidParams"] = -32602] = "InvalidParams";
  ErrorCode2[ErrorCode2["InternalError"] = -32603] = "InternalError";
})(ErrorCode || (ErrorCode = {}));
var JSONRPCErrorSchema = external_exports.object({
  jsonrpc: external_exports.literal(JSONRPC_VERSION),
  id: RequestIdSchema,
  error: external_exports.object({
    /**
     * The error type that occurred.
     */
    code: external_exports.number().int(),
    /**
     * A short description of the error. The message SHOULD be limited to a concise single sentence.
     */
    message: external_exports.string(),
    /**
     * Additional information about the error. The value of this member is defined by the sender (e.g. detailed error information, nested errors etc.).
     */
    data: external_exports.optional(external_exports.unknown())
  })
}).strict();
var isJSONRPCError = (value) => JSONRPCErrorSchema.safeParse(value).success;
var JSONRPCMessageSchema = external_exports.union([
  JSONRPCRequestSchema,
  JSONRPCNotificationSchema,
  JSONRPCResponseSchema,
  JSONRPCErrorSchema
]);
var EmptyResultSchema = ResultSchema.strict();
var CancelledNotificationSchema = NotificationSchema.extend({
  method: external_exports.literal("notifications/cancelled"),
  params: BaseNotificationParamsSchema.extend({
    /**
     * The ID of the request to cancel.
     *
     * This MUST correspond to the ID of a request previously issued in the same direction.
     */
    requestId: RequestIdSchema,
    /**
     * An optional string describing the reason for the cancellation. This MAY be logged or presented to the user.
     */
    reason: external_exports.string().optional()
  })
});
var BaseMetadataSchema = external_exports.object({
  /** Intended for programmatic or logical use, but used as a display name in past specs or fallback */
  name: external_exports.string(),
  /**
  * Intended for UI and end-user contexts — optimized to be human-readable and easily understood,
  * even by those unfamiliar with domain-specific terminology.
  *
  * If not provided, the name should be used for display (except for Tool,
  * where `annotations.title` should be given precedence over using `name`,
  * if present).
  */
  title: external_exports.optional(external_exports.string())
}).passthrough();
var ImplementationSchema = BaseMetadataSchema.extend({
  version: external_exports.string()
});
var ClientCapabilitiesSchema = external_exports.object({
  /**
   * Experimental, non-standard capabilities that the client supports.
   */
  experimental: external_exports.optional(external_exports.object({}).passthrough()),
  /**
   * Present if the client supports sampling from an LLM.
   */
  sampling: external_exports.optional(external_exports.object({}).passthrough()),
  /**
   * Present if the client supports eliciting user input.
   */
  elicitation: external_exports.optional(external_exports.object({}).passthrough()),
  /**
   * Present if the client supports listing roots.
   */
  roots: external_exports.optional(external_exports.object({
    /**
     * Whether the client supports issuing notifications for changes to the roots list.
     */
    listChanged: external_exports.optional(external_exports.boolean())
  }).passthrough())
}).passthrough();
var InitializeRequestSchema = RequestSchema.extend({
  method: external_exports.literal("initialize"),
  params: BaseRequestParamsSchema.extend({
    /**
     * The latest version of the Model Context Protocol that the client supports. The client MAY decide to support older versions as well.
     */
    protocolVersion: external_exports.string(),
    capabilities: ClientCapabilitiesSchema,
    clientInfo: ImplementationSchema
  })
});
var ServerCapabilitiesSchema = external_exports.object({
  /**
   * Experimental, non-standard capabilities that the server supports.
   */
  experimental: external_exports.optional(external_exports.object({}).passthrough()),
  /**
   * Present if the server supports sending log messages to the client.
   */
  logging: external_exports.optional(external_exports.object({}).passthrough()),
  /**
   * Present if the server supports sending completions to the client.
   */
  completions: external_exports.optional(external_exports.object({}).passthrough()),
  /**
   * Present if the server offers any prompt templates.
   */
  prompts: external_exports.optional(external_exports.object({
    /**
     * Whether this server supports issuing notifications for changes to the prompt list.
     */
    listChanged: external_exports.optional(external_exports.boolean())
  }).passthrough()),
  /**
   * Present if the server offers any resources to read.
   */
  resources: external_exports.optional(external_exports.object({
    /**
     * Whether this server supports clients subscribing to resource updates.
     */
    subscribe: external_exports.optional(external_exports.boolean()),
    /**
     * Whether this server supports issuing notifications for changes to the resource list.
     */
    listChanged: external_exports.optional(external_exports.boolean())
  }).passthrough()),
  /**
   * Present if the server offers any tools to call.
   */
  tools: external_exports.optional(external_exports.object({
    /**
     * Whether this server supports issuing notifications for changes to the tool list.
     */
    listChanged: external_exports.optional(external_exports.boolean())
  }).passthrough())
}).passthrough();
var InitializeResultSchema = ResultSchema.extend({
  /**
   * The version of the Model Context Protocol that the server wants to use. This may not match the version that the client requested. If the client cannot support this version, it MUST disconnect.
   */
  protocolVersion: external_exports.string(),
  capabilities: ServerCapabilitiesSchema,
  serverInfo: ImplementationSchema,
  /**
   * Instructions describing how to use the server and its features.
   *
   * This can be used by clients to improve the LLM's understanding of available tools, resources, etc. It can be thought of like a "hint" to the model. For example, this information MAY be added to the system prompt.
   */
  instructions: external_exports.optional(external_exports.string())
});
var InitializedNotificationSchema = NotificationSchema.extend({
  method: external_exports.literal("notifications/initialized")
});
var PingRequestSchema = RequestSchema.extend({
  method: external_exports.literal("ping")
});
var ProgressSchema = external_exports.object({
  /**
   * The progress thus far. This should increase every time progress is made, even if the total is unknown.
   */
  progress: external_exports.number(),
  /**
   * Total number of items to process (or total progress required), if known.
   */
  total: external_exports.optional(external_exports.number()),
  /**
   * An optional message describing the current progress.
   */
  message: external_exports.optional(external_exports.string())
}).passthrough();
var ProgressNotificationSchema = NotificationSchema.extend({
  method: external_exports.literal("notifications/progress"),
  params: BaseNotificationParamsSchema.merge(ProgressSchema).extend({
    /**
     * The progress token which was given in the initial request, used to associate this notification with the request that is proceeding.
     */
    progressToken: ProgressTokenSchema
  })
});
var PaginatedRequestSchema = RequestSchema.extend({
  params: BaseRequestParamsSchema.extend({
    /**
     * An opaque token representing the current pagination position.
     * If provided, the server should return results starting after this cursor.
     */
    cursor: external_exports.optional(CursorSchema)
  }).optional()
});
var PaginatedResultSchema = ResultSchema.extend({
  /**
   * An opaque token representing the pagination position after the last returned result.
   * If present, there may be more results available.
   */
  nextCursor: external_exports.optional(CursorSchema)
});
var ResourceContentsSchema = external_exports.object({
  /**
   * The URI of this resource.
   */
  uri: external_exports.string(),
  /**
   * The MIME type of this resource, if known.
   */
  mimeType: external_exports.optional(external_exports.string()),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: external_exports.optional(external_exports.object({}).passthrough())
}).passthrough();
var TextResourceContentsSchema = ResourceContentsSchema.extend({
  /**
   * The text of the item. This must only be set if the item can actually be represented as text (not binary data).
   */
  text: external_exports.string()
});
var Base64Schema = external_exports.string().refine((val) => {
  try {
    atob(val);
    return true;
  } catch (_a) {
    return false;
  }
}, { message: "Invalid Base64 string" });
var BlobResourceContentsSchema = ResourceContentsSchema.extend({
  /**
   * A base64-encoded string representing the binary data of the item.
   */
  blob: Base64Schema
});
var ResourceSchema = BaseMetadataSchema.extend({
  /**
   * The URI of this resource.
   */
  uri: external_exports.string(),
  /**
   * A description of what this resource represents.
   *
   * This can be used by clients to improve the LLM's understanding of available resources. It can be thought of like a "hint" to the model.
   */
  description: external_exports.optional(external_exports.string()),
  /**
   * The MIME type of this resource, if known.
   */
  mimeType: external_exports.optional(external_exports.string()),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: external_exports.optional(external_exports.object({}).passthrough())
});
var ResourceTemplateSchema = BaseMetadataSchema.extend({
  /**
   * A URI template (according to RFC 6570) that can be used to construct resource URIs.
   */
  uriTemplate: external_exports.string(),
  /**
   * A description of what this template is for.
   *
   * This can be used by clients to improve the LLM's understanding of available resources. It can be thought of like a "hint" to the model.
   */
  description: external_exports.optional(external_exports.string()),
  /**
   * The MIME type for all resources that match this template. This should only be included if all resources matching this template have the same type.
   */
  mimeType: external_exports.optional(external_exports.string()),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: external_exports.optional(external_exports.object({}).passthrough())
});
var ListResourcesRequestSchema = PaginatedRequestSchema.extend({
  method: external_exports.literal("resources/list")
});
var ListResourcesResultSchema = PaginatedResultSchema.extend({
  resources: external_exports.array(ResourceSchema)
});
var ListResourceTemplatesRequestSchema = PaginatedRequestSchema.extend({
  method: external_exports.literal("resources/templates/list")
});
var ListResourceTemplatesResultSchema = PaginatedResultSchema.extend({
  resourceTemplates: external_exports.array(ResourceTemplateSchema)
});
var ReadResourceRequestSchema = RequestSchema.extend({
  method: external_exports.literal("resources/read"),
  params: BaseRequestParamsSchema.extend({
    /**
     * The URI of the resource to read. The URI can use any protocol; it is up to the server how to interpret it.
     */
    uri: external_exports.string()
  })
});
var ReadResourceResultSchema = ResultSchema.extend({
  contents: external_exports.array(external_exports.union([TextResourceContentsSchema, BlobResourceContentsSchema]))
});
var ResourceListChangedNotificationSchema = NotificationSchema.extend({
  method: external_exports.literal("notifications/resources/list_changed")
});
var SubscribeRequestSchema = RequestSchema.extend({
  method: external_exports.literal("resources/subscribe"),
  params: BaseRequestParamsSchema.extend({
    /**
     * The URI of the resource to subscribe to. The URI can use any protocol; it is up to the server how to interpret it.
     */
    uri: external_exports.string()
  })
});
var UnsubscribeRequestSchema = RequestSchema.extend({
  method: external_exports.literal("resources/unsubscribe"),
  params: BaseRequestParamsSchema.extend({
    /**
     * The URI of the resource to unsubscribe from.
     */
    uri: external_exports.string()
  })
});
var ResourceUpdatedNotificationSchema = NotificationSchema.extend({
  method: external_exports.literal("notifications/resources/updated"),
  params: BaseNotificationParamsSchema.extend({
    /**
     * The URI of the resource that has been updated. This might be a sub-resource of the one that the client actually subscribed to.
     */
    uri: external_exports.string()
  })
});
var PromptArgumentSchema = external_exports.object({
  /**
   * The name of the argument.
   */
  name: external_exports.string(),
  /**
   * A human-readable description of the argument.
   */
  description: external_exports.optional(external_exports.string()),
  /**
   * Whether this argument must be provided.
   */
  required: external_exports.optional(external_exports.boolean())
}).passthrough();
var PromptSchema = BaseMetadataSchema.extend({
  /**
   * An optional description of what this prompt provides
   */
  description: external_exports.optional(external_exports.string()),
  /**
   * A list of arguments to use for templating the prompt.
   */
  arguments: external_exports.optional(external_exports.array(PromptArgumentSchema)),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: external_exports.optional(external_exports.object({}).passthrough())
});
var ListPromptsRequestSchema = PaginatedRequestSchema.extend({
  method: external_exports.literal("prompts/list")
});
var ListPromptsResultSchema = PaginatedResultSchema.extend({
  prompts: external_exports.array(PromptSchema)
});
var GetPromptRequestSchema = RequestSchema.extend({
  method: external_exports.literal("prompts/get"),
  params: BaseRequestParamsSchema.extend({
    /**
     * The name of the prompt or prompt template.
     */
    name: external_exports.string(),
    /**
     * Arguments to use for templating the prompt.
     */
    arguments: external_exports.optional(external_exports.record(external_exports.string()))
  })
});
var TextContentSchema = external_exports.object({
  type: external_exports.literal("text"),
  /**
   * The text content of the message.
   */
  text: external_exports.string(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: external_exports.optional(external_exports.object({}).passthrough())
}).passthrough();
var ImageContentSchema = external_exports.object({
  type: external_exports.literal("image"),
  /**
   * The base64-encoded image data.
   */
  data: Base64Schema,
  /**
   * The MIME type of the image. Different providers may support different image types.
   */
  mimeType: external_exports.string(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: external_exports.optional(external_exports.object({}).passthrough())
}).passthrough();
var AudioContentSchema = external_exports.object({
  type: external_exports.literal("audio"),
  /**
   * The base64-encoded audio data.
   */
  data: Base64Schema,
  /**
   * The MIME type of the audio. Different providers may support different audio types.
   */
  mimeType: external_exports.string(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: external_exports.optional(external_exports.object({}).passthrough())
}).passthrough();
var EmbeddedResourceSchema = external_exports.object({
  type: external_exports.literal("resource"),
  resource: external_exports.union([TextResourceContentsSchema, BlobResourceContentsSchema]),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: external_exports.optional(external_exports.object({}).passthrough())
}).passthrough();
var ResourceLinkSchema = ResourceSchema.extend({
  type: external_exports.literal("resource_link")
});
var ContentBlockSchema = external_exports.union([
  TextContentSchema,
  ImageContentSchema,
  AudioContentSchema,
  ResourceLinkSchema,
  EmbeddedResourceSchema
]);
var PromptMessageSchema = external_exports.object({
  role: external_exports.enum(["user", "assistant"]),
  content: ContentBlockSchema
}).passthrough();
var GetPromptResultSchema = ResultSchema.extend({
  /**
   * An optional description for the prompt.
   */
  description: external_exports.optional(external_exports.string()),
  messages: external_exports.array(PromptMessageSchema)
});
var PromptListChangedNotificationSchema = NotificationSchema.extend({
  method: external_exports.literal("notifications/prompts/list_changed")
});
var ToolAnnotationsSchema = external_exports.object({
  /**
   * A human-readable title for the tool.
   */
  title: external_exports.optional(external_exports.string()),
  /**
   * If true, the tool does not modify its environment.
   *
   * Default: false
   */
  readOnlyHint: external_exports.optional(external_exports.boolean()),
  /**
   * If true, the tool may perform destructive updates to its environment.
   * If false, the tool performs only additive updates.
   *
   * (This property is meaningful only when `readOnlyHint == false`)
   *
   * Default: true
   */
  destructiveHint: external_exports.optional(external_exports.boolean()),
  /**
   * If true, calling the tool repeatedly with the same arguments
   * will have no additional effect on the its environment.
   *
   * (This property is meaningful only when `readOnlyHint == false`)
   *
   * Default: false
   */
  idempotentHint: external_exports.optional(external_exports.boolean()),
  /**
   * If true, this tool may interact with an "open world" of external
   * entities. If false, the tool's domain of interaction is closed.
   * For example, the world of a web search tool is open, whereas that
   * of a memory tool is not.
   *
   * Default: true
   */
  openWorldHint: external_exports.optional(external_exports.boolean())
}).passthrough();
var ToolSchema = BaseMetadataSchema.extend({
  /**
   * A human-readable description of the tool.
   */
  description: external_exports.optional(external_exports.string()),
  /**
   * A JSON Schema object defining the expected parameters for the tool.
   */
  inputSchema: external_exports.object({
    type: external_exports.literal("object"),
    properties: external_exports.optional(external_exports.object({}).passthrough()),
    required: external_exports.optional(external_exports.array(external_exports.string()))
  }).passthrough(),
  /**
   * An optional JSON Schema object defining the structure of the tool's output returned in
   * the structuredContent field of a CallToolResult.
   */
  outputSchema: external_exports.optional(external_exports.object({
    type: external_exports.literal("object"),
    properties: external_exports.optional(external_exports.object({}).passthrough()),
    required: external_exports.optional(external_exports.array(external_exports.string()))
  }).passthrough()),
  /**
   * Optional additional tool information.
   */
  annotations: external_exports.optional(ToolAnnotationsSchema),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: external_exports.optional(external_exports.object({}).passthrough())
});
var ListToolsRequestSchema = PaginatedRequestSchema.extend({
  method: external_exports.literal("tools/list")
});
var ListToolsResultSchema = PaginatedResultSchema.extend({
  tools: external_exports.array(ToolSchema)
});
var CallToolResultSchema = ResultSchema.extend({
  /**
   * A list of content objects that represent the result of the tool call.
   *
   * If the Tool does not define an outputSchema, this field MUST be present in the result.
   * For backwards compatibility, this field is always present, but it may be empty.
   */
  content: external_exports.array(ContentBlockSchema).default([]),
  /**
   * An object containing structured tool output.
   *
   * If the Tool defines an outputSchema, this field MUST be present in the result, and contain a JSON object that matches the schema.
   */
  structuredContent: external_exports.object({}).passthrough().optional(),
  /**
   * Whether the tool call ended in an error.
   *
   * If not set, this is assumed to be false (the call was successful).
   *
   * Any errors that originate from the tool SHOULD be reported inside the result
   * object, with `isError` set to true, _not_ as an MCP protocol-level error
   * response. Otherwise, the LLM would not be able to see that an error occurred
   * and self-correct.
   *
   * However, any errors in _finding_ the tool, an error indicating that the
   * server does not support tool calls, or any other exceptional conditions,
   * should be reported as an MCP error response.
   */
  isError: external_exports.optional(external_exports.boolean())
});
var CompatibilityCallToolResultSchema = CallToolResultSchema.or(ResultSchema.extend({
  toolResult: external_exports.unknown()
}));
var CallToolRequestSchema = RequestSchema.extend({
  method: external_exports.literal("tools/call"),
  params: BaseRequestParamsSchema.extend({
    name: external_exports.string(),
    arguments: external_exports.optional(external_exports.record(external_exports.unknown()))
  })
});
var ToolListChangedNotificationSchema = NotificationSchema.extend({
  method: external_exports.literal("notifications/tools/list_changed")
});
var LoggingLevelSchema = external_exports.enum([
  "debug",
  "info",
  "notice",
  "warning",
  "error",
  "critical",
  "alert",
  "emergency"
]);
var SetLevelRequestSchema = RequestSchema.extend({
  method: external_exports.literal("logging/setLevel"),
  params: BaseRequestParamsSchema.extend({
    /**
     * The level of logging that the client wants to receive from the server. The server should send all logs at this level and higher (i.e., more severe) to the client as notifications/logging/message.
     */
    level: LoggingLevelSchema
  })
});
var LoggingMessageNotificationSchema = NotificationSchema.extend({
  method: external_exports.literal("notifications/message"),
  params: BaseNotificationParamsSchema.extend({
    /**
     * The severity of this log message.
     */
    level: LoggingLevelSchema,
    /**
     * An optional name of the logger issuing this message.
     */
    logger: external_exports.optional(external_exports.string()),
    /**
     * The data to be logged, such as a string message or an object. Any JSON serializable type is allowed here.
     */
    data: external_exports.unknown()
  })
});
var ModelHintSchema = external_exports.object({
  /**
   * A hint for a model name.
   */
  name: external_exports.string().optional()
}).passthrough();
var ModelPreferencesSchema = external_exports.object({
  /**
   * Optional hints to use for model selection.
   */
  hints: external_exports.optional(external_exports.array(ModelHintSchema)),
  /**
   * How much to prioritize cost when selecting a model.
   */
  costPriority: external_exports.optional(external_exports.number().min(0).max(1)),
  /**
   * How much to prioritize sampling speed (latency) when selecting a model.
   */
  speedPriority: external_exports.optional(external_exports.number().min(0).max(1)),
  /**
   * How much to prioritize intelligence and capabilities when selecting a model.
   */
  intelligencePriority: external_exports.optional(external_exports.number().min(0).max(1))
}).passthrough();
var SamplingMessageSchema = external_exports.object({
  role: external_exports.enum(["user", "assistant"]),
  content: external_exports.union([TextContentSchema, ImageContentSchema, AudioContentSchema])
}).passthrough();
var CreateMessageRequestSchema = RequestSchema.extend({
  method: external_exports.literal("sampling/createMessage"),
  params: BaseRequestParamsSchema.extend({
    messages: external_exports.array(SamplingMessageSchema),
    /**
     * An optional system prompt the server wants to use for sampling. The client MAY modify or omit this prompt.
     */
    systemPrompt: external_exports.optional(external_exports.string()),
    /**
     * A request to include context from one or more MCP servers (including the caller), to be attached to the prompt. The client MAY ignore this request.
     */
    includeContext: external_exports.optional(external_exports.enum(["none", "thisServer", "allServers"])),
    temperature: external_exports.optional(external_exports.number()),
    /**
     * The maximum number of tokens to sample, as requested by the server. The client MAY choose to sample fewer tokens than requested.
     */
    maxTokens: external_exports.number().int(),
    stopSequences: external_exports.optional(external_exports.array(external_exports.string())),
    /**
     * Optional metadata to pass through to the LLM provider. The format of this metadata is provider-specific.
     */
    metadata: external_exports.optional(external_exports.object({}).passthrough()),
    /**
     * The server's preferences for which model to select.
     */
    modelPreferences: external_exports.optional(ModelPreferencesSchema)
  })
});
var CreateMessageResultSchema = ResultSchema.extend({
  /**
   * The name of the model that generated the message.
   */
  model: external_exports.string(),
  /**
   * The reason why sampling stopped.
   */
  stopReason: external_exports.optional(external_exports.enum(["endTurn", "stopSequence", "maxTokens"]).or(external_exports.string())),
  role: external_exports.enum(["user", "assistant"]),
  content: external_exports.discriminatedUnion("type", [
    TextContentSchema,
    ImageContentSchema,
    AudioContentSchema
  ])
});
var BooleanSchemaSchema = external_exports.object({
  type: external_exports.literal("boolean"),
  title: external_exports.optional(external_exports.string()),
  description: external_exports.optional(external_exports.string()),
  default: external_exports.optional(external_exports.boolean())
}).passthrough();
var StringSchemaSchema = external_exports.object({
  type: external_exports.literal("string"),
  title: external_exports.optional(external_exports.string()),
  description: external_exports.optional(external_exports.string()),
  minLength: external_exports.optional(external_exports.number()),
  maxLength: external_exports.optional(external_exports.number()),
  format: external_exports.optional(external_exports.enum(["email", "uri", "date", "date-time"]))
}).passthrough();
var NumberSchemaSchema = external_exports.object({
  type: external_exports.enum(["number", "integer"]),
  title: external_exports.optional(external_exports.string()),
  description: external_exports.optional(external_exports.string()),
  minimum: external_exports.optional(external_exports.number()),
  maximum: external_exports.optional(external_exports.number())
}).passthrough();
var EnumSchemaSchema = external_exports.object({
  type: external_exports.literal("string"),
  title: external_exports.optional(external_exports.string()),
  description: external_exports.optional(external_exports.string()),
  enum: external_exports.array(external_exports.string()),
  enumNames: external_exports.optional(external_exports.array(external_exports.string()))
}).passthrough();
var PrimitiveSchemaDefinitionSchema = external_exports.union([
  BooleanSchemaSchema,
  StringSchemaSchema,
  NumberSchemaSchema,
  EnumSchemaSchema
]);
var ElicitRequestSchema = RequestSchema.extend({
  method: external_exports.literal("elicitation/create"),
  params: BaseRequestParamsSchema.extend({
    /**
     * The message to present to the user.
     */
    message: external_exports.string(),
    /**
     * The schema for the requested user input.
     */
    requestedSchema: external_exports.object({
      type: external_exports.literal("object"),
      properties: external_exports.record(external_exports.string(), PrimitiveSchemaDefinitionSchema),
      required: external_exports.optional(external_exports.array(external_exports.string()))
    }).passthrough()
  })
});
var ElicitResultSchema = ResultSchema.extend({
  /**
   * The user's response action.
   */
  action: external_exports.enum(["accept", "decline", "cancel"]),
  /**
   * The collected user input content (only present if action is "accept").
   */
  content: external_exports.optional(external_exports.record(external_exports.string(), external_exports.unknown()))
});
var ResourceTemplateReferenceSchema = external_exports.object({
  type: external_exports.literal("ref/resource"),
  /**
   * The URI or URI template of the resource.
   */
  uri: external_exports.string()
}).passthrough();
var PromptReferenceSchema = external_exports.object({
  type: external_exports.literal("ref/prompt"),
  /**
   * The name of the prompt or prompt template
   */
  name: external_exports.string()
}).passthrough();
var CompleteRequestSchema = RequestSchema.extend({
  method: external_exports.literal("completion/complete"),
  params: BaseRequestParamsSchema.extend({
    ref: external_exports.union([PromptReferenceSchema, ResourceTemplateReferenceSchema]),
    /**
     * The argument's information
     */
    argument: external_exports.object({
      /**
       * The name of the argument
       */
      name: external_exports.string(),
      /**
       * The value of the argument to use for completion matching.
       */
      value: external_exports.string()
    }).passthrough(),
    context: external_exports.optional(external_exports.object({
      /**
       * Previously-resolved variables in a URI template or prompt.
       */
      arguments: external_exports.optional(external_exports.record(external_exports.string(), external_exports.string()))
    }))
  })
});
var CompleteResultSchema = ResultSchema.extend({
  completion: external_exports.object({
    /**
     * An array of completion values. Must not exceed 100 items.
     */
    values: external_exports.array(external_exports.string()).max(100),
    /**
     * The total number of completion options available. This can exceed the number of values actually sent in the response.
     */
    total: external_exports.optional(external_exports.number().int()),
    /**
     * Indicates whether there are additional completion options beyond those provided in the current response, even if the exact total is unknown.
     */
    hasMore: external_exports.optional(external_exports.boolean())
  }).passthrough()
});
var RootSchema = external_exports.object({
  /**
   * The URI identifying the root. This *must* start with file:// for now.
   */
  uri: external_exports.string().startsWith("file://"),
  /**
   * An optional name for the root.
   */
  name: external_exports.optional(external_exports.string()),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: external_exports.optional(external_exports.object({}).passthrough())
}).passthrough();
var ListRootsRequestSchema = RequestSchema.extend({
  method: external_exports.literal("roots/list")
});
var ListRootsResultSchema = ResultSchema.extend({
  roots: external_exports.array(RootSchema)
});
var RootsListChangedNotificationSchema = NotificationSchema.extend({
  method: external_exports.literal("notifications/roots/list_changed")
});
var ClientRequestSchema = external_exports.union([
  PingRequestSchema,
  InitializeRequestSchema,
  CompleteRequestSchema,
  SetLevelRequestSchema,
  GetPromptRequestSchema,
  ListPromptsRequestSchema,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ReadResourceRequestSchema,
  SubscribeRequestSchema,
  UnsubscribeRequestSchema,
  CallToolRequestSchema,
  ListToolsRequestSchema
]);
var ClientNotificationSchema = external_exports.union([
  CancelledNotificationSchema,
  ProgressNotificationSchema,
  InitializedNotificationSchema,
  RootsListChangedNotificationSchema
]);
var ClientResultSchema = external_exports.union([
  EmptyResultSchema,
  CreateMessageResultSchema,
  ElicitResultSchema,
  ListRootsResultSchema
]);
var ServerRequestSchema = external_exports.union([
  PingRequestSchema,
  CreateMessageRequestSchema,
  ElicitRequestSchema,
  ListRootsRequestSchema
]);
var ServerNotificationSchema = external_exports.union([
  CancelledNotificationSchema,
  ProgressNotificationSchema,
  LoggingMessageNotificationSchema,
  ResourceUpdatedNotificationSchema,
  ResourceListChangedNotificationSchema,
  ToolListChangedNotificationSchema,
  PromptListChangedNotificationSchema
]);
var ServerResultSchema = external_exports.union([
  EmptyResultSchema,
  InitializeResultSchema,
  CompleteResultSchema,
  GetPromptResultSchema,
  ListPromptsResultSchema,
  ListResourcesResultSchema,
  ListResourceTemplatesResultSchema,
  ReadResourceResultSchema,
  CallToolResultSchema,
  ListToolsResultSchema
]);
var McpError = class extends Error {
  constructor(code, message, data) {
    super(`MCP error ${code}: ${message}`);
    this.code = code;
    this.data = data;
    this.name = "McpError";
  }
};

// node_modules/@modelcontextprotocol/sdk/dist/esm/shared/protocol.js
var DEFAULT_REQUEST_TIMEOUT_MSEC = 6e4;
var Protocol = class {
  constructor(_options) {
    this._options = _options;
    this._requestMessageId = 0;
    this._requestHandlers = /* @__PURE__ */ new Map();
    this._requestHandlerAbortControllers = /* @__PURE__ */ new Map();
    this._notificationHandlers = /* @__PURE__ */ new Map();
    this._responseHandlers = /* @__PURE__ */ new Map();
    this._progressHandlers = /* @__PURE__ */ new Map();
    this._timeoutInfo = /* @__PURE__ */ new Map();
    this._pendingDebouncedNotifications = /* @__PURE__ */ new Set();
    this.setNotificationHandler(CancelledNotificationSchema, (notification) => {
      const controller = this._requestHandlerAbortControllers.get(notification.params.requestId);
      controller === null || controller === void 0 ? void 0 : controller.abort(notification.params.reason);
    });
    this.setNotificationHandler(ProgressNotificationSchema, (notification) => {
      this._onprogress(notification);
    });
    this.setRequestHandler(
      PingRequestSchema,
      // Automatic pong by default.
      (_request) => ({})
    );
  }
  _setupTimeout(messageId, timeout, maxTotalTimeout, onTimeout, resetTimeoutOnProgress = false) {
    this._timeoutInfo.set(messageId, {
      timeoutId: setTimeout(onTimeout, timeout),
      startTime: Date.now(),
      timeout,
      maxTotalTimeout,
      resetTimeoutOnProgress,
      onTimeout
    });
  }
  _resetTimeout(messageId) {
    const info = this._timeoutInfo.get(messageId);
    if (!info)
      return false;
    const totalElapsed = Date.now() - info.startTime;
    if (info.maxTotalTimeout && totalElapsed >= info.maxTotalTimeout) {
      this._timeoutInfo.delete(messageId);
      throw new McpError(ErrorCode.RequestTimeout, "Maximum total timeout exceeded", { maxTotalTimeout: info.maxTotalTimeout, totalElapsed });
    }
    clearTimeout(info.timeoutId);
    info.timeoutId = setTimeout(info.onTimeout, info.timeout);
    return true;
  }
  _cleanupTimeout(messageId) {
    const info = this._timeoutInfo.get(messageId);
    if (info) {
      clearTimeout(info.timeoutId);
      this._timeoutInfo.delete(messageId);
    }
  }
  /**
   * Attaches to the given transport, starts it, and starts listening for messages.
   *
   * The Protocol object assumes ownership of the Transport, replacing any callbacks that have already been set, and expects that it is the only user of the Transport instance going forward.
   */
  async connect(transport) {
    var _a, _b, _c;
    this._transport = transport;
    const _onclose = (_a = this.transport) === null || _a === void 0 ? void 0 : _a.onclose;
    this._transport.onclose = () => {
      _onclose === null || _onclose === void 0 ? void 0 : _onclose();
      this._onclose();
    };
    const _onerror = (_b = this.transport) === null || _b === void 0 ? void 0 : _b.onerror;
    this._transport.onerror = (error) => {
      _onerror === null || _onerror === void 0 ? void 0 : _onerror(error);
      this._onerror(error);
    };
    const _onmessage = (_c = this._transport) === null || _c === void 0 ? void 0 : _c.onmessage;
    this._transport.onmessage = (message, extra) => {
      _onmessage === null || _onmessage === void 0 ? void 0 : _onmessage(message, extra);
      if (isJSONRPCResponse(message) || isJSONRPCError(message)) {
        this._onresponse(message);
      } else if (isJSONRPCRequest(message)) {
        this._onrequest(message, extra);
      } else if (isJSONRPCNotification(message)) {
        this._onnotification(message);
      } else {
        this._onerror(new Error(`Unknown message type: ${JSON.stringify(message)}`));
      }
    };
    await this._transport.start();
  }
  _onclose() {
    var _a;
    const responseHandlers = this._responseHandlers;
    this._responseHandlers = /* @__PURE__ */ new Map();
    this._progressHandlers.clear();
    this._pendingDebouncedNotifications.clear();
    this._transport = void 0;
    (_a = this.onclose) === null || _a === void 0 ? void 0 : _a.call(this);
    const error = new McpError(ErrorCode.ConnectionClosed, "Connection closed");
    for (const handler of responseHandlers.values()) {
      handler(error);
    }
  }
  _onerror(error) {
    var _a;
    (_a = this.onerror) === null || _a === void 0 ? void 0 : _a.call(this, error);
  }
  _onnotification(notification) {
    var _a;
    const handler = (_a = this._notificationHandlers.get(notification.method)) !== null && _a !== void 0 ? _a : this.fallbackNotificationHandler;
    if (handler === void 0) {
      return;
    }
    Promise.resolve().then(() => handler(notification)).catch((error) => this._onerror(new Error(`Uncaught error in notification handler: ${error}`)));
  }
  _onrequest(request, extra) {
    var _a, _b;
    const handler = (_a = this._requestHandlers.get(request.method)) !== null && _a !== void 0 ? _a : this.fallbackRequestHandler;
    const capturedTransport = this._transport;
    if (handler === void 0) {
      capturedTransport === null || capturedTransport === void 0 ? void 0 : capturedTransport.send({
        jsonrpc: "2.0",
        id: request.id,
        error: {
          code: ErrorCode.MethodNotFound,
          message: "Method not found"
        }
      }).catch((error) => this._onerror(new Error(`Failed to send an error response: ${error}`)));
      return;
    }
    const abortController = new AbortController();
    this._requestHandlerAbortControllers.set(request.id, abortController);
    const fullExtra = {
      signal: abortController.signal,
      sessionId: capturedTransport === null || capturedTransport === void 0 ? void 0 : capturedTransport.sessionId,
      _meta: (_b = request.params) === null || _b === void 0 ? void 0 : _b._meta,
      sendNotification: (notification) => this.notification(notification, { relatedRequestId: request.id }),
      sendRequest: (r, resultSchema, options) => this.request(r, resultSchema, { ...options, relatedRequestId: request.id }),
      authInfo: extra === null || extra === void 0 ? void 0 : extra.authInfo,
      requestId: request.id,
      requestInfo: extra === null || extra === void 0 ? void 0 : extra.requestInfo
    };
    Promise.resolve().then(() => handler(request, fullExtra)).then((result) => {
      if (abortController.signal.aborted) {
        return;
      }
      return capturedTransport === null || capturedTransport === void 0 ? void 0 : capturedTransport.send({
        result,
        jsonrpc: "2.0",
        id: request.id
      });
    }, (error) => {
      var _a2;
      if (abortController.signal.aborted) {
        return;
      }
      return capturedTransport === null || capturedTransport === void 0 ? void 0 : capturedTransport.send({
        jsonrpc: "2.0",
        id: request.id,
        error: {
          code: Number.isSafeInteger(error["code"]) ? error["code"] : ErrorCode.InternalError,
          message: (_a2 = error.message) !== null && _a2 !== void 0 ? _a2 : "Internal error"
        }
      });
    }).catch((error) => this._onerror(new Error(`Failed to send response: ${error}`))).finally(() => {
      this._requestHandlerAbortControllers.delete(request.id);
    });
  }
  _onprogress(notification) {
    const { progressToken, ...params } = notification.params;
    const messageId = Number(progressToken);
    const handler = this._progressHandlers.get(messageId);
    if (!handler) {
      this._onerror(new Error(`Received a progress notification for an unknown token: ${JSON.stringify(notification)}`));
      return;
    }
    const responseHandler = this._responseHandlers.get(messageId);
    const timeoutInfo = this._timeoutInfo.get(messageId);
    if (timeoutInfo && responseHandler && timeoutInfo.resetTimeoutOnProgress) {
      try {
        this._resetTimeout(messageId);
      } catch (error) {
        responseHandler(error);
        return;
      }
    }
    handler(params);
  }
  _onresponse(response) {
    const messageId = Number(response.id);
    const handler = this._responseHandlers.get(messageId);
    if (handler === void 0) {
      this._onerror(new Error(`Received a response for an unknown message ID: ${JSON.stringify(response)}`));
      return;
    }
    this._responseHandlers.delete(messageId);
    this._progressHandlers.delete(messageId);
    this._cleanupTimeout(messageId);
    if (isJSONRPCResponse(response)) {
      handler(response);
    } else {
      const error = new McpError(response.error.code, response.error.message, response.error.data);
      handler(error);
    }
  }
  get transport() {
    return this._transport;
  }
  /**
   * Closes the connection.
   */
  async close() {
    var _a;
    await ((_a = this._transport) === null || _a === void 0 ? void 0 : _a.close());
  }
  /**
   * Sends a request and wait for a response.
   *
   * Do not use this method to emit notifications! Use notification() instead.
   */
  request(request, resultSchema, options) {
    const { relatedRequestId, resumptionToken, onresumptiontoken } = options !== null && options !== void 0 ? options : {};
    return new Promise((resolve2, reject) => {
      var _a, _b, _c, _d, _e, _f;
      if (!this._transport) {
        reject(new Error("Not connected"));
        return;
      }
      if (((_a = this._options) === null || _a === void 0 ? void 0 : _a.enforceStrictCapabilities) === true) {
        this.assertCapabilityForMethod(request.method);
      }
      (_b = options === null || options === void 0 ? void 0 : options.signal) === null || _b === void 0 ? void 0 : _b.throwIfAborted();
      const messageId = this._requestMessageId++;
      const jsonrpcRequest = {
        ...request,
        jsonrpc: "2.0",
        id: messageId
      };
      if (options === null || options === void 0 ? void 0 : options.onprogress) {
        this._progressHandlers.set(messageId, options.onprogress);
        jsonrpcRequest.params = {
          ...request.params,
          _meta: {
            ...((_c = request.params) === null || _c === void 0 ? void 0 : _c._meta) || {},
            progressToken: messageId
          }
        };
      }
      const cancel = (reason) => {
        var _a2;
        this._responseHandlers.delete(messageId);
        this._progressHandlers.delete(messageId);
        this._cleanupTimeout(messageId);
        (_a2 = this._transport) === null || _a2 === void 0 ? void 0 : _a2.send({
          jsonrpc: "2.0",
          method: "notifications/cancelled",
          params: {
            requestId: messageId,
            reason: String(reason)
          }
        }, { relatedRequestId, resumptionToken, onresumptiontoken }).catch((error) => this._onerror(new Error(`Failed to send cancellation: ${error}`)));
        reject(reason);
      };
      this._responseHandlers.set(messageId, (response) => {
        var _a2;
        if ((_a2 = options === null || options === void 0 ? void 0 : options.signal) === null || _a2 === void 0 ? void 0 : _a2.aborted) {
          return;
        }
        if (response instanceof Error) {
          return reject(response);
        }
        try {
          const result = resultSchema.parse(response.result);
          resolve2(result);
        } catch (error) {
          reject(error);
        }
      });
      (_d = options === null || options === void 0 ? void 0 : options.signal) === null || _d === void 0 ? void 0 : _d.addEventListener("abort", () => {
        var _a2;
        cancel((_a2 = options === null || options === void 0 ? void 0 : options.signal) === null || _a2 === void 0 ? void 0 : _a2.reason);
      });
      const timeout = (_e = options === null || options === void 0 ? void 0 : options.timeout) !== null && _e !== void 0 ? _e : DEFAULT_REQUEST_TIMEOUT_MSEC;
      const timeoutHandler = () => cancel(new McpError(ErrorCode.RequestTimeout, "Request timed out", { timeout }));
      this._setupTimeout(messageId, timeout, options === null || options === void 0 ? void 0 : options.maxTotalTimeout, timeoutHandler, (_f = options === null || options === void 0 ? void 0 : options.resetTimeoutOnProgress) !== null && _f !== void 0 ? _f : false);
      this._transport.send(jsonrpcRequest, { relatedRequestId, resumptionToken, onresumptiontoken }).catch((error) => {
        this._cleanupTimeout(messageId);
        reject(error);
      });
    });
  }
  /**
   * Emits a notification, which is a one-way message that does not expect a response.
   */
  async notification(notification, options) {
    var _a, _b;
    if (!this._transport) {
      throw new Error("Not connected");
    }
    this.assertNotificationCapability(notification.method);
    const debouncedMethods = (_b = (_a = this._options) === null || _a === void 0 ? void 0 : _a.debouncedNotificationMethods) !== null && _b !== void 0 ? _b : [];
    const canDebounce = debouncedMethods.includes(notification.method) && !notification.params && !(options === null || options === void 0 ? void 0 : options.relatedRequestId);
    if (canDebounce) {
      if (this._pendingDebouncedNotifications.has(notification.method)) {
        return;
      }
      this._pendingDebouncedNotifications.add(notification.method);
      Promise.resolve().then(() => {
        var _a2;
        this._pendingDebouncedNotifications.delete(notification.method);
        if (!this._transport) {
          return;
        }
        const jsonrpcNotification2 = {
          ...notification,
          jsonrpc: "2.0"
        };
        (_a2 = this._transport) === null || _a2 === void 0 ? void 0 : _a2.send(jsonrpcNotification2, options).catch((error) => this._onerror(error));
      });
      return;
    }
    const jsonrpcNotification = {
      ...notification,
      jsonrpc: "2.0"
    };
    await this._transport.send(jsonrpcNotification, options);
  }
  /**
   * Registers a handler to invoke when this protocol object receives a request with the given method.
   *
   * Note that this will replace any previous request handler for the same method.
   */
  setRequestHandler(requestSchema, handler) {
    const method = requestSchema.shape.method.value;
    this.assertRequestHandlerCapability(method);
    this._requestHandlers.set(method, (request, extra) => {
      return Promise.resolve(handler(requestSchema.parse(request), extra));
    });
  }
  /**
   * Removes the request handler for the given method.
   */
  removeRequestHandler(method) {
    this._requestHandlers.delete(method);
  }
  /**
   * Asserts that a request handler has not already been set for the given method, in preparation for a new one being automatically installed.
   */
  assertCanSetRequestHandler(method) {
    if (this._requestHandlers.has(method)) {
      throw new Error(`A request handler for ${method} already exists, which would be overridden`);
    }
  }
  /**
   * Registers a handler to invoke when this protocol object receives a notification with the given method.
   *
   * Note that this will replace any previous notification handler for the same method.
   */
  setNotificationHandler(notificationSchema, handler) {
    this._notificationHandlers.set(notificationSchema.shape.method.value, (notification) => Promise.resolve(handler(notificationSchema.parse(notification))));
  }
  /**
   * Removes the notification handler for the given method.
   */
  removeNotificationHandler(method) {
    this._notificationHandlers.delete(method);
  }
};
function mergeCapabilities(base, additional) {
  return Object.entries(additional).reduce((acc, [key, value]) => {
    if (value && typeof value === "object") {
      acc[key] = acc[key] ? { ...acc[key], ...value } : value;
    } else {
      acc[key] = value;
    }
    return acc;
  }, { ...base });
}

// node_modules/@modelcontextprotocol/sdk/dist/esm/server/index.js
var import_ajv = __toESM(require_ajv(), 1);
var Server = class extends Protocol {
  /**
   * Initializes this server with the given name and version information.
   */
  constructor(_serverInfo, options) {
    var _a;
    super(options);
    this._serverInfo = _serverInfo;
    this._capabilities = (_a = options === null || options === void 0 ? void 0 : options.capabilities) !== null && _a !== void 0 ? _a : {};
    this._instructions = options === null || options === void 0 ? void 0 : options.instructions;
    this.setRequestHandler(InitializeRequestSchema, (request) => this._oninitialize(request));
    this.setNotificationHandler(InitializedNotificationSchema, () => {
      var _a2;
      return (_a2 = this.oninitialized) === null || _a2 === void 0 ? void 0 : _a2.call(this);
    });
  }
  /**
   * Registers new capabilities. This can only be called before connecting to a transport.
   *
   * The new capabilities will be merged with any existing capabilities previously given (e.g., at initialization).
   */
  registerCapabilities(capabilities) {
    if (this.transport) {
      throw new Error("Cannot register capabilities after connecting to transport");
    }
    this._capabilities = mergeCapabilities(this._capabilities, capabilities);
  }
  assertCapabilityForMethod(method) {
    var _a, _b, _c;
    switch (method) {
      case "sampling/createMessage":
        if (!((_a = this._clientCapabilities) === null || _a === void 0 ? void 0 : _a.sampling)) {
          throw new Error(`Client does not support sampling (required for ${method})`);
        }
        break;
      case "elicitation/create":
        if (!((_b = this._clientCapabilities) === null || _b === void 0 ? void 0 : _b.elicitation)) {
          throw new Error(`Client does not support elicitation (required for ${method})`);
        }
        break;
      case "roots/list":
        if (!((_c = this._clientCapabilities) === null || _c === void 0 ? void 0 : _c.roots)) {
          throw new Error(`Client does not support listing roots (required for ${method})`);
        }
        break;
      case "ping":
        break;
    }
  }
  assertNotificationCapability(method) {
    switch (method) {
      case "notifications/message":
        if (!this._capabilities.logging) {
          throw new Error(`Server does not support logging (required for ${method})`);
        }
        break;
      case "notifications/resources/updated":
      case "notifications/resources/list_changed":
        if (!this._capabilities.resources) {
          throw new Error(`Server does not support notifying about resources (required for ${method})`);
        }
        break;
      case "notifications/tools/list_changed":
        if (!this._capabilities.tools) {
          throw new Error(`Server does not support notifying of tool list changes (required for ${method})`);
        }
        break;
      case "notifications/prompts/list_changed":
        if (!this._capabilities.prompts) {
          throw new Error(`Server does not support notifying of prompt list changes (required for ${method})`);
        }
        break;
      case "notifications/cancelled":
        break;
      case "notifications/progress":
        break;
    }
  }
  assertRequestHandlerCapability(method) {
    switch (method) {
      case "sampling/createMessage":
        if (!this._capabilities.sampling) {
          throw new Error(`Server does not support sampling (required for ${method})`);
        }
        break;
      case "logging/setLevel":
        if (!this._capabilities.logging) {
          throw new Error(`Server does not support logging (required for ${method})`);
        }
        break;
      case "prompts/get":
      case "prompts/list":
        if (!this._capabilities.prompts) {
          throw new Error(`Server does not support prompts (required for ${method})`);
        }
        break;
      case "resources/list":
      case "resources/templates/list":
      case "resources/read":
        if (!this._capabilities.resources) {
          throw new Error(`Server does not support resources (required for ${method})`);
        }
        break;
      case "tools/call":
      case "tools/list":
        if (!this._capabilities.tools) {
          throw new Error(`Server does not support tools (required for ${method})`);
        }
        break;
      case "ping":
      case "initialize":
        break;
    }
  }
  async _oninitialize(request) {
    const requestedVersion = request.params.protocolVersion;
    this._clientCapabilities = request.params.capabilities;
    this._clientVersion = request.params.clientInfo;
    const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requestedVersion) ? requestedVersion : LATEST_PROTOCOL_VERSION;
    return {
      protocolVersion,
      capabilities: this.getCapabilities(),
      serverInfo: this._serverInfo,
      ...this._instructions && { instructions: this._instructions }
    };
  }
  /**
   * After initialization has completed, this will be populated with the client's reported capabilities.
   */
  getClientCapabilities() {
    return this._clientCapabilities;
  }
  /**
   * After initialization has completed, this will be populated with information about the client's name and version.
   */
  getClientVersion() {
    return this._clientVersion;
  }
  getCapabilities() {
    return this._capabilities;
  }
  async ping() {
    return this.request({ method: "ping" }, EmptyResultSchema);
  }
  async createMessage(params, options) {
    return this.request({ method: "sampling/createMessage", params }, CreateMessageResultSchema, options);
  }
  async elicitInput(params, options) {
    const result = await this.request({ method: "elicitation/create", params }, ElicitResultSchema, options);
    if (result.action === "accept" && result.content) {
      try {
        const ajv = new import_ajv.default();
        const validate = ajv.compile(params.requestedSchema);
        const isValid2 = validate(result.content);
        if (!isValid2) {
          throw new McpError(ErrorCode.InvalidParams, `Elicitation response content does not match requested schema: ${ajv.errorsText(validate.errors)}`);
        }
      } catch (error) {
        if (error instanceof McpError) {
          throw error;
        }
        throw new McpError(ErrorCode.InternalError, `Error validating elicitation response: ${error}`);
      }
    }
    return result;
  }
  async listRoots(params, options) {
    return this.request({ method: "roots/list", params }, ListRootsResultSchema, options);
  }
  async sendLoggingMessage(params) {
    return this.notification({ method: "notifications/message", params });
  }
  async sendResourceUpdated(params) {
    return this.notification({
      method: "notifications/resources/updated",
      params
    });
  }
  async sendResourceListChanged() {
    return this.notification({
      method: "notifications/resources/list_changed"
    });
  }
  async sendToolListChanged() {
    return this.notification({ method: "notifications/tools/list_changed" });
  }
  async sendPromptListChanged() {
    return this.notification({ method: "notifications/prompts/list_changed" });
  }
};

// node_modules/zod-to-json-schema/dist/esm/Options.js
var ignoreOverride = Symbol("Let zodToJsonSchema decide on which parser to use");
var defaultOptions = {
  name: void 0,
  $refStrategy: "root",
  basePath: ["#"],
  effectStrategy: "input",
  pipeStrategy: "all",
  dateStrategy: "format:date-time",
  mapStrategy: "entries",
  removeAdditionalStrategy: "passthrough",
  allowedAdditionalProperties: true,
  rejectedAdditionalProperties: false,
  definitionPath: "definitions",
  target: "jsonSchema7",
  strictUnions: false,
  definitions: {},
  errorMessages: false,
  markdownDescription: false,
  patternStrategy: "escape",
  applyRegexFlags: false,
  emailStrategy: "format:email",
  base64Strategy: "contentEncoding:base64",
  nameStrategy: "ref",
  openAiAnyTypeName: "OpenAiAnyType"
};
var getDefaultOptions = (options) => typeof options === "string" ? {
  ...defaultOptions,
  name: options
} : {
  ...defaultOptions,
  ...options
};

// node_modules/zod-to-json-schema/dist/esm/Refs.js
var getRefs = (options) => {
  const _options = getDefaultOptions(options);
  const currentPath = _options.name !== void 0 ? [..._options.basePath, _options.definitionPath, _options.name] : _options.basePath;
  return {
    ..._options,
    flags: { hasReferencedOpenAiAnyType: false },
    currentPath,
    propertyPath: void 0,
    seen: new Map(Object.entries(_options.definitions).map(([name, def]) => [
      def._def,
      {
        def: def._def,
        path: [..._options.basePath, _options.definitionPath, name],
        // Resolution of references will be forced even though seen, so it's ok that the schema is undefined here for now.
        jsonSchema: void 0
      }
    ]))
  };
};

// node_modules/zod-to-json-schema/dist/esm/errorMessages.js
function addErrorMessage(res, key, errorMessage, refs) {
  if (!refs?.errorMessages)
    return;
  if (errorMessage) {
    res.errorMessage = {
      ...res.errorMessage,
      [key]: errorMessage
    };
  }
}
function setResponseValueAndErrors(res, key, value, errorMessage, refs) {
  res[key] = value;
  addErrorMessage(res, key, errorMessage, refs);
}

// node_modules/zod-to-json-schema/dist/esm/getRelativePath.js
var getRelativePath = (pathA, pathB) => {
  let i = 0;
  for (; i < pathA.length && i < pathB.length; i++) {
    if (pathA[i] !== pathB[i])
      break;
  }
  return [(pathA.length - i).toString(), ...pathB.slice(i)].join("/");
};

// node_modules/zod-to-json-schema/dist/esm/parsers/any.js
function parseAnyDef(refs) {
  if (refs.target !== "openAi") {
    return {};
  }
  const anyDefinitionPath = [
    ...refs.basePath,
    refs.definitionPath,
    refs.openAiAnyTypeName
  ];
  refs.flags.hasReferencedOpenAiAnyType = true;
  return {
    $ref: refs.$refStrategy === "relative" ? getRelativePath(anyDefinitionPath, refs.currentPath) : anyDefinitionPath.join("/")
  };
}

// node_modules/zod-to-json-schema/dist/esm/parsers/array.js
function parseArrayDef(def, refs) {
  const res = {
    type: "array"
  };
  if (def.type?._def && def.type?._def?.typeName !== ZodFirstPartyTypeKind.ZodAny) {
    res.items = parseDef(def.type._def, {
      ...refs,
      currentPath: [...refs.currentPath, "items"]
    });
  }
  if (def.minLength) {
    setResponseValueAndErrors(res, "minItems", def.minLength.value, def.minLength.message, refs);
  }
  if (def.maxLength) {
    setResponseValueAndErrors(res, "maxItems", def.maxLength.value, def.maxLength.message, refs);
  }
  if (def.exactLength) {
    setResponseValueAndErrors(res, "minItems", def.exactLength.value, def.exactLength.message, refs);
    setResponseValueAndErrors(res, "maxItems", def.exactLength.value, def.exactLength.message, refs);
  }
  return res;
}

// node_modules/zod-to-json-schema/dist/esm/parsers/bigint.js
function parseBigintDef(def, refs) {
  const res = {
    type: "integer",
    format: "int64"
  };
  if (!def.checks)
    return res;
  for (const check of def.checks) {
    switch (check.kind) {
      case "min":
        if (refs.target === "jsonSchema7") {
          if (check.inclusive) {
            setResponseValueAndErrors(res, "minimum", check.value, check.message, refs);
          } else {
            setResponseValueAndErrors(res, "exclusiveMinimum", check.value, check.message, refs);
          }
        } else {
          if (!check.inclusive) {
            res.exclusiveMinimum = true;
          }
          setResponseValueAndErrors(res, "minimum", check.value, check.message, refs);
        }
        break;
      case "max":
        if (refs.target === "jsonSchema7") {
          if (check.inclusive) {
            setResponseValueAndErrors(res, "maximum", check.value, check.message, refs);
          } else {
            setResponseValueAndErrors(res, "exclusiveMaximum", check.value, check.message, refs);
          }
        } else {
          if (!check.inclusive) {
            res.exclusiveMaximum = true;
          }
          setResponseValueAndErrors(res, "maximum", check.value, check.message, refs);
        }
        break;
      case "multipleOf":
        setResponseValueAndErrors(res, "multipleOf", check.value, check.message, refs);
        break;
    }
  }
  return res;
}

// node_modules/zod-to-json-schema/dist/esm/parsers/boolean.js
function parseBooleanDef() {
  return {
    type: "boolean"
  };
}

// node_modules/zod-to-json-schema/dist/esm/parsers/branded.js
function parseBrandedDef(_def, refs) {
  return parseDef(_def.type._def, refs);
}

// node_modules/zod-to-json-schema/dist/esm/parsers/catch.js
var parseCatchDef = (def, refs) => {
  return parseDef(def.innerType._def, refs);
};

// node_modules/zod-to-json-schema/dist/esm/parsers/date.js
function parseDateDef(def, refs, overrideDateStrategy) {
  const strategy = overrideDateStrategy ?? refs.dateStrategy;
  if (Array.isArray(strategy)) {
    return {
      anyOf: strategy.map((item, i) => parseDateDef(def, refs, item))
    };
  }
  switch (strategy) {
    case "string":
    case "format:date-time":
      return {
        type: "string",
        format: "date-time"
      };
    case "format:date":
      return {
        type: "string",
        format: "date"
      };
    case "integer":
      return integerDateParser(def, refs);
  }
}
var integerDateParser = (def, refs) => {
  const res = {
    type: "integer",
    format: "unix-time"
  };
  if (refs.target === "openApi3") {
    return res;
  }
  for (const check of def.checks) {
    switch (check.kind) {
      case "min":
        setResponseValueAndErrors(
          res,
          "minimum",
          check.value,
          // This is in milliseconds
          check.message,
          refs
        );
        break;
      case "max":
        setResponseValueAndErrors(
          res,
          "maximum",
          check.value,
          // This is in milliseconds
          check.message,
          refs
        );
        break;
    }
  }
  return res;
};

// node_modules/zod-to-json-schema/dist/esm/parsers/default.js
function parseDefaultDef(_def, refs) {
  return {
    ...parseDef(_def.innerType._def, refs),
    default: _def.defaultValue()
  };
}

// node_modules/zod-to-json-schema/dist/esm/parsers/effects.js
function parseEffectsDef(_def, refs) {
  return refs.effectStrategy === "input" ? parseDef(_def.schema._def, refs) : parseAnyDef(refs);
}

// node_modules/zod-to-json-schema/dist/esm/parsers/enum.js
function parseEnumDef(def) {
  return {
    type: "string",
    enum: Array.from(def.values)
  };
}

// node_modules/zod-to-json-schema/dist/esm/parsers/intersection.js
var isJsonSchema7AllOfType = (type) => {
  if ("type" in type && type.type === "string")
    return false;
  return "allOf" in type;
};
function parseIntersectionDef(def, refs) {
  const allOf = [
    parseDef(def.left._def, {
      ...refs,
      currentPath: [...refs.currentPath, "allOf", "0"]
    }),
    parseDef(def.right._def, {
      ...refs,
      currentPath: [...refs.currentPath, "allOf", "1"]
    })
  ].filter((x) => !!x);
  let unevaluatedProperties = refs.target === "jsonSchema2019-09" ? { unevaluatedProperties: false } : void 0;
  const mergedAllOf = [];
  allOf.forEach((schema) => {
    if (isJsonSchema7AllOfType(schema)) {
      mergedAllOf.push(...schema.allOf);
      if (schema.unevaluatedProperties === void 0) {
        unevaluatedProperties = void 0;
      }
    } else {
      let nestedSchema = schema;
      if ("additionalProperties" in schema && schema.additionalProperties === false) {
        const { additionalProperties, ...rest } = schema;
        nestedSchema = rest;
      } else {
        unevaluatedProperties = void 0;
      }
      mergedAllOf.push(nestedSchema);
    }
  });
  return mergedAllOf.length ? {
    allOf: mergedAllOf,
    ...unevaluatedProperties
  } : void 0;
}

// node_modules/zod-to-json-schema/dist/esm/parsers/literal.js
function parseLiteralDef(def, refs) {
  const parsedType = typeof def.value;
  if (parsedType !== "bigint" && parsedType !== "number" && parsedType !== "boolean" && parsedType !== "string") {
    return {
      type: Array.isArray(def.value) ? "array" : "object"
    };
  }
  if (refs.target === "openApi3") {
    return {
      type: parsedType === "bigint" ? "integer" : parsedType,
      enum: [def.value]
    };
  }
  return {
    type: parsedType === "bigint" ? "integer" : parsedType,
    const: def.value
  };
}

// node_modules/zod-to-json-schema/dist/esm/parsers/string.js
var emojiRegex2 = void 0;
var zodPatterns = {
  /**
   * `c` was changed to `[cC]` to replicate /i flag
   */
  cuid: /^[cC][^\s-]{8,}$/,
  cuid2: /^[0-9a-z]+$/,
  ulid: /^[0-9A-HJKMNP-TV-Z]{26}$/,
  /**
   * `a-z` was added to replicate /i flag
   */
  email: /^(?!\.)(?!.*\.\.)([a-zA-Z0-9_'+\-\.]*)[a-zA-Z0-9_+-]@([a-zA-Z0-9][a-zA-Z0-9\-]*\.)+[a-zA-Z]{2,}$/,
  /**
   * Constructed a valid Unicode RegExp
   *
   * Lazily instantiate since this type of regex isn't supported
   * in all envs (e.g. React Native).
   *
   * See:
   * https://github.com/colinhacks/zod/issues/2433
   * Fix in Zod:
   * https://github.com/colinhacks/zod/commit/9340fd51e48576a75adc919bff65dbc4a5d4c99b
   */
  emoji: () => {
    if (emojiRegex2 === void 0) {
      emojiRegex2 = RegExp("^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$", "u");
    }
    return emojiRegex2;
  },
  /**
   * Unused
   */
  uuid: /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/,
  /**
   * Unused
   */
  ipv4: /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/,
  ipv4Cidr: /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/(3[0-2]|[12]?[0-9])$/,
  /**
   * Unused
   */
  ipv6: /^(([a-f0-9]{1,4}:){7}|::([a-f0-9]{1,4}:){0,6}|([a-f0-9]{1,4}:){1}:([a-f0-9]{1,4}:){0,5}|([a-f0-9]{1,4}:){2}:([a-f0-9]{1,4}:){0,4}|([a-f0-9]{1,4}:){3}:([a-f0-9]{1,4}:){0,3}|([a-f0-9]{1,4}:){4}:([a-f0-9]{1,4}:){0,2}|([a-f0-9]{1,4}:){5}:([a-f0-9]{1,4}:){0,1})([a-f0-9]{1,4}|(((25[0-5])|(2[0-4][0-9])|(1[0-9]{2})|([0-9]{1,2}))\.){3}((25[0-5])|(2[0-4][0-9])|(1[0-9]{2})|([0-9]{1,2})))$/,
  ipv6Cidr: /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/,
  base64: /^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$/,
  base64url: /^([0-9a-zA-Z-_]{4})*(([0-9a-zA-Z-_]{2}(==)?)|([0-9a-zA-Z-_]{3}(=)?))?$/,
  nanoid: /^[a-zA-Z0-9_-]{21}$/,
  jwt: /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/
};
function parseStringDef(def, refs) {
  const res = {
    type: "string"
  };
  if (def.checks) {
    for (const check of def.checks) {
      switch (check.kind) {
        case "min":
          setResponseValueAndErrors(res, "minLength", typeof res.minLength === "number" ? Math.max(res.minLength, check.value) : check.value, check.message, refs);
          break;
        case "max":
          setResponseValueAndErrors(res, "maxLength", typeof res.maxLength === "number" ? Math.min(res.maxLength, check.value) : check.value, check.message, refs);
          break;
        case "email":
          switch (refs.emailStrategy) {
            case "format:email":
              addFormat(res, "email", check.message, refs);
              break;
            case "format:idn-email":
              addFormat(res, "idn-email", check.message, refs);
              break;
            case "pattern:zod":
              addPattern(res, zodPatterns.email, check.message, refs);
              break;
          }
          break;
        case "url":
          addFormat(res, "uri", check.message, refs);
          break;
        case "uuid":
          addFormat(res, "uuid", check.message, refs);
          break;
        case "regex":
          addPattern(res, check.regex, check.message, refs);
          break;
        case "cuid":
          addPattern(res, zodPatterns.cuid, check.message, refs);
          break;
        case "cuid2":
          addPattern(res, zodPatterns.cuid2, check.message, refs);
          break;
        case "startsWith":
          addPattern(res, RegExp(`^${escapeLiteralCheckValue(check.value, refs)}`), check.message, refs);
          break;
        case "endsWith":
          addPattern(res, RegExp(`${escapeLiteralCheckValue(check.value, refs)}$`), check.message, refs);
          break;
        case "datetime":
          addFormat(res, "date-time", check.message, refs);
          break;
        case "date":
          addFormat(res, "date", check.message, refs);
          break;
        case "time":
          addFormat(res, "time", check.message, refs);
          break;
        case "duration":
          addFormat(res, "duration", check.message, refs);
          break;
        case "length":
          setResponseValueAndErrors(res, "minLength", typeof res.minLength === "number" ? Math.max(res.minLength, check.value) : check.value, check.message, refs);
          setResponseValueAndErrors(res, "maxLength", typeof res.maxLength === "number" ? Math.min(res.maxLength, check.value) : check.value, check.message, refs);
          break;
        case "includes": {
          addPattern(res, RegExp(escapeLiteralCheckValue(check.value, refs)), check.message, refs);
          break;
        }
        case "ip": {
          if (check.version !== "v6") {
            addFormat(res, "ipv4", check.message, refs);
          }
          if (check.version !== "v4") {
            addFormat(res, "ipv6", check.message, refs);
          }
          break;
        }
        case "base64url":
          addPattern(res, zodPatterns.base64url, check.message, refs);
          break;
        case "jwt":
          addPattern(res, zodPatterns.jwt, check.message, refs);
          break;
        case "cidr": {
          if (check.version !== "v6") {
            addPattern(res, zodPatterns.ipv4Cidr, check.message, refs);
          }
          if (check.version !== "v4") {
            addPattern(res, zodPatterns.ipv6Cidr, check.message, refs);
          }
          break;
        }
        case "emoji":
          addPattern(res, zodPatterns.emoji(), check.message, refs);
          break;
        case "ulid": {
          addPattern(res, zodPatterns.ulid, check.message, refs);
          break;
        }
        case "base64": {
          switch (refs.base64Strategy) {
            case "format:binary": {
              addFormat(res, "binary", check.message, refs);
              break;
            }
            case "contentEncoding:base64": {
              setResponseValueAndErrors(res, "contentEncoding", "base64", check.message, refs);
              break;
            }
            case "pattern:zod": {
              addPattern(res, zodPatterns.base64, check.message, refs);
              break;
            }
          }
          break;
        }
        case "nanoid": {
          addPattern(res, zodPatterns.nanoid, check.message, refs);
        }
        case "toLowerCase":
        case "toUpperCase":
        case "trim":
          break;
        default:
          /* @__PURE__ */ ((_) => {
          })(check);
      }
    }
  }
  return res;
}
function escapeLiteralCheckValue(literal, refs) {
  return refs.patternStrategy === "escape" ? escapeNonAlphaNumeric(literal) : literal;
}
var ALPHA_NUMERIC = new Set("ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvxyz0123456789");
function escapeNonAlphaNumeric(source) {
  let result = "";
  for (let i = 0; i < source.length; i++) {
    if (!ALPHA_NUMERIC.has(source[i])) {
      result += "\\";
    }
    result += source[i];
  }
  return result;
}
function addFormat(schema, value, message, refs) {
  if (schema.format || schema.anyOf?.some((x) => x.format)) {
    if (!schema.anyOf) {
      schema.anyOf = [];
    }
    if (schema.format) {
      schema.anyOf.push({
        format: schema.format,
        ...schema.errorMessage && refs.errorMessages && {
          errorMessage: { format: schema.errorMessage.format }
        }
      });
      delete schema.format;
      if (schema.errorMessage) {
        delete schema.errorMessage.format;
        if (Object.keys(schema.errorMessage).length === 0) {
          delete schema.errorMessage;
        }
      }
    }
    schema.anyOf.push({
      format: value,
      ...message && refs.errorMessages && { errorMessage: { format: message } }
    });
  } else {
    setResponseValueAndErrors(schema, "format", value, message, refs);
  }
}
function addPattern(schema, regex, message, refs) {
  if (schema.pattern || schema.allOf?.some((x) => x.pattern)) {
    if (!schema.allOf) {
      schema.allOf = [];
    }
    if (schema.pattern) {
      schema.allOf.push({
        pattern: schema.pattern,
        ...schema.errorMessage && refs.errorMessages && {
          errorMessage: { pattern: schema.errorMessage.pattern }
        }
      });
      delete schema.pattern;
      if (schema.errorMessage) {
        delete schema.errorMessage.pattern;
        if (Object.keys(schema.errorMessage).length === 0) {
          delete schema.errorMessage;
        }
      }
    }
    schema.allOf.push({
      pattern: stringifyRegExpWithFlags(regex, refs),
      ...message && refs.errorMessages && { errorMessage: { pattern: message } }
    });
  } else {
    setResponseValueAndErrors(schema, "pattern", stringifyRegExpWithFlags(regex, refs), message, refs);
  }
}
function stringifyRegExpWithFlags(regex, refs) {
  if (!refs.applyRegexFlags || !regex.flags) {
    return regex.source;
  }
  const flags = {
    i: regex.flags.includes("i"),
    m: regex.flags.includes("m"),
    s: regex.flags.includes("s")
    // `.` matches newlines
  };
  const source = flags.i ? regex.source.toLowerCase() : regex.source;
  let pattern = "";
  let isEscaped = false;
  let inCharGroup = false;
  let inCharRange = false;
  for (let i = 0; i < source.length; i++) {
    if (isEscaped) {
      pattern += source[i];
      isEscaped = false;
      continue;
    }
    if (flags.i) {
      if (inCharGroup) {
        if (source[i].match(/[a-z]/)) {
          if (inCharRange) {
            pattern += source[i];
            pattern += `${source[i - 2]}-${source[i]}`.toUpperCase();
            inCharRange = false;
          } else if (source[i + 1] === "-" && source[i + 2]?.match(/[a-z]/)) {
            pattern += source[i];
            inCharRange = true;
          } else {
            pattern += `${source[i]}${source[i].toUpperCase()}`;
          }
          continue;
        }
      } else if (source[i].match(/[a-z]/)) {
        pattern += `[${source[i]}${source[i].toUpperCase()}]`;
        continue;
      }
    }
    if (flags.m) {
      if (source[i] === "^") {
        pattern += `(^|(?<=[\r
]))`;
        continue;
      } else if (source[i] === "$") {
        pattern += `($|(?=[\r
]))`;
        continue;
      }
    }
    if (flags.s && source[i] === ".") {
      pattern += inCharGroup ? `${source[i]}\r
` : `[${source[i]}\r
]`;
      continue;
    }
    pattern += source[i];
    if (source[i] === "\\") {
      isEscaped = true;
    } else if (inCharGroup && source[i] === "]") {
      inCharGroup = false;
    } else if (!inCharGroup && source[i] === "[") {
      inCharGroup = true;
    }
  }
  try {
    new RegExp(pattern);
  } catch {
    console.warn(`Could not convert regex pattern at ${refs.currentPath.join("/")} to a flag-independent form! Falling back to the flag-ignorant source`);
    return regex.source;
  }
  return pattern;
}

// node_modules/zod-to-json-schema/dist/esm/parsers/record.js
function parseRecordDef(def, refs) {
  if (refs.target === "openAi") {
    console.warn("Warning: OpenAI may not support records in schemas! Try an array of key-value pairs instead.");
  }
  if (refs.target === "openApi3" && def.keyType?._def.typeName === ZodFirstPartyTypeKind.ZodEnum) {
    return {
      type: "object",
      required: def.keyType._def.values,
      properties: def.keyType._def.values.reduce((acc, key) => ({
        ...acc,
        [key]: parseDef(def.valueType._def, {
          ...refs,
          currentPath: [...refs.currentPath, "properties", key]
        }) ?? parseAnyDef(refs)
      }), {}),
      additionalProperties: refs.rejectedAdditionalProperties
    };
  }
  const schema = {
    type: "object",
    additionalProperties: parseDef(def.valueType._def, {
      ...refs,
      currentPath: [...refs.currentPath, "additionalProperties"]
    }) ?? refs.allowedAdditionalProperties
  };
  if (refs.target === "openApi3") {
    return schema;
  }
  if (def.keyType?._def.typeName === ZodFirstPartyTypeKind.ZodString && def.keyType._def.checks?.length) {
    const { type, ...keyType } = parseStringDef(def.keyType._def, refs);
    return {
      ...schema,
      propertyNames: keyType
    };
  } else if (def.keyType?._def.typeName === ZodFirstPartyTypeKind.ZodEnum) {
    return {
      ...schema,
      propertyNames: {
        enum: def.keyType._def.values
      }
    };
  } else if (def.keyType?._def.typeName === ZodFirstPartyTypeKind.ZodBranded && def.keyType._def.type._def.typeName === ZodFirstPartyTypeKind.ZodString && def.keyType._def.type._def.checks?.length) {
    const { type, ...keyType } = parseBrandedDef(def.keyType._def, refs);
    return {
      ...schema,
      propertyNames: keyType
    };
  }
  return schema;
}

// node_modules/zod-to-json-schema/dist/esm/parsers/map.js
function parseMapDef(def, refs) {
  if (refs.mapStrategy === "record") {
    return parseRecordDef(def, refs);
  }
  const keys = parseDef(def.keyType._def, {
    ...refs,
    currentPath: [...refs.currentPath, "items", "items", "0"]
  }) || parseAnyDef(refs);
  const values = parseDef(def.valueType._def, {
    ...refs,
    currentPath: [...refs.currentPath, "items", "items", "1"]
  }) || parseAnyDef(refs);
  return {
    type: "array",
    maxItems: 125,
    items: {
      type: "array",
      items: [keys, values],
      minItems: 2,
      maxItems: 2
    }
  };
}

// node_modules/zod-to-json-schema/dist/esm/parsers/nativeEnum.js
function parseNativeEnumDef(def) {
  const object = def.values;
  const actualKeys = Object.keys(def.values).filter((key) => {
    return typeof object[object[key]] !== "number";
  });
  const actualValues = actualKeys.map((key) => object[key]);
  const parsedTypes = Array.from(new Set(actualValues.map((values) => typeof values)));
  return {
    type: parsedTypes.length === 1 ? parsedTypes[0] === "string" ? "string" : "number" : ["string", "number"],
    enum: actualValues
  };
}

// node_modules/zod-to-json-schema/dist/esm/parsers/never.js
function parseNeverDef(refs) {
  return refs.target === "openAi" ? void 0 : {
    not: parseAnyDef({
      ...refs,
      currentPath: [...refs.currentPath, "not"]
    })
  };
}

// node_modules/zod-to-json-schema/dist/esm/parsers/null.js
function parseNullDef(refs) {
  return refs.target === "openApi3" ? {
    enum: ["null"],
    nullable: true
  } : {
    type: "null"
  };
}

// node_modules/zod-to-json-schema/dist/esm/parsers/union.js
var primitiveMappings = {
  ZodString: "string",
  ZodNumber: "number",
  ZodBigInt: "integer",
  ZodBoolean: "boolean",
  ZodNull: "null"
};
function parseUnionDef(def, refs) {
  if (refs.target === "openApi3")
    return asAnyOf(def, refs);
  const options = def.options instanceof Map ? Array.from(def.options.values()) : def.options;
  if (options.every((x) => x._def.typeName in primitiveMappings && (!x._def.checks || !x._def.checks.length))) {
    const types = options.reduce((types2, x) => {
      const type = primitiveMappings[x._def.typeName];
      return type && !types2.includes(type) ? [...types2, type] : types2;
    }, []);
    return {
      type: types.length > 1 ? types : types[0]
    };
  } else if (options.every((x) => x._def.typeName === "ZodLiteral" && !x.description)) {
    const types = options.reduce((acc, x) => {
      const type = typeof x._def.value;
      switch (type) {
        case "string":
        case "number":
        case "boolean":
          return [...acc, type];
        case "bigint":
          return [...acc, "integer"];
        case "object":
          if (x._def.value === null)
            return [...acc, "null"];
        case "symbol":
        case "undefined":
        case "function":
        default:
          return acc;
      }
    }, []);
    if (types.length === options.length) {
      const uniqueTypes = types.filter((x, i, a) => a.indexOf(x) === i);
      return {
        type: uniqueTypes.length > 1 ? uniqueTypes : uniqueTypes[0],
        enum: options.reduce((acc, x) => {
          return acc.includes(x._def.value) ? acc : [...acc, x._def.value];
        }, [])
      };
    }
  } else if (options.every((x) => x._def.typeName === "ZodEnum")) {
    return {
      type: "string",
      enum: options.reduce((acc, x) => [
        ...acc,
        ...x._def.values.filter((x2) => !acc.includes(x2))
      ], [])
    };
  }
  return asAnyOf(def, refs);
}
var asAnyOf = (def, refs) => {
  const anyOf = (def.options instanceof Map ? Array.from(def.options.values()) : def.options).map((x, i) => parseDef(x._def, {
    ...refs,
    currentPath: [...refs.currentPath, "anyOf", `${i}`]
  })).filter((x) => !!x && (!refs.strictUnions || typeof x === "object" && Object.keys(x).length > 0));
  return anyOf.length ? { anyOf } : void 0;
};

// node_modules/zod-to-json-schema/dist/esm/parsers/nullable.js
function parseNullableDef(def, refs) {
  if (["ZodString", "ZodNumber", "ZodBigInt", "ZodBoolean", "ZodNull"].includes(def.innerType._def.typeName) && (!def.innerType._def.checks || !def.innerType._def.checks.length)) {
    if (refs.target === "openApi3") {
      return {
        type: primitiveMappings[def.innerType._def.typeName],
        nullable: true
      };
    }
    return {
      type: [
        primitiveMappings[def.innerType._def.typeName],
        "null"
      ]
    };
  }
  if (refs.target === "openApi3") {
    const base2 = parseDef(def.innerType._def, {
      ...refs,
      currentPath: [...refs.currentPath]
    });
    if (base2 && "$ref" in base2)
      return { allOf: [base2], nullable: true };
    return base2 && { ...base2, nullable: true };
  }
  const base = parseDef(def.innerType._def, {
    ...refs,
    currentPath: [...refs.currentPath, "anyOf", "0"]
  });
  return base && { anyOf: [base, { type: "null" }] };
}

// node_modules/zod-to-json-schema/dist/esm/parsers/number.js
function parseNumberDef(def, refs) {
  const res = {
    type: "number"
  };
  if (!def.checks)
    return res;
  for (const check of def.checks) {
    switch (check.kind) {
      case "int":
        res.type = "integer";
        addErrorMessage(res, "type", check.message, refs);
        break;
      case "min":
        if (refs.target === "jsonSchema7") {
          if (check.inclusive) {
            setResponseValueAndErrors(res, "minimum", check.value, check.message, refs);
          } else {
            setResponseValueAndErrors(res, "exclusiveMinimum", check.value, check.message, refs);
          }
        } else {
          if (!check.inclusive) {
            res.exclusiveMinimum = true;
          }
          setResponseValueAndErrors(res, "minimum", check.value, check.message, refs);
        }
        break;
      case "max":
        if (refs.target === "jsonSchema7") {
          if (check.inclusive) {
            setResponseValueAndErrors(res, "maximum", check.value, check.message, refs);
          } else {
            setResponseValueAndErrors(res, "exclusiveMaximum", check.value, check.message, refs);
          }
        } else {
          if (!check.inclusive) {
            res.exclusiveMaximum = true;
          }
          setResponseValueAndErrors(res, "maximum", check.value, check.message, refs);
        }
        break;
      case "multipleOf":
        setResponseValueAndErrors(res, "multipleOf", check.value, check.message, refs);
        break;
    }
  }
  return res;
}

// node_modules/zod-to-json-schema/dist/esm/parsers/object.js
function parseObjectDef(def, refs) {
  const forceOptionalIntoNullable = refs.target === "openAi";
  const result = {
    type: "object",
    properties: {}
  };
  const required = [];
  const shape = def.shape();
  for (const propName in shape) {
    let propDef = shape[propName];
    if (propDef === void 0 || propDef._def === void 0) {
      continue;
    }
    let propOptional = safeIsOptional(propDef);
    if (propOptional && forceOptionalIntoNullable) {
      if (propDef._def.typeName === "ZodOptional") {
        propDef = propDef._def.innerType;
      }
      if (!propDef.isNullable()) {
        propDef = propDef.nullable();
      }
      propOptional = false;
    }
    const parsedDef = parseDef(propDef._def, {
      ...refs,
      currentPath: [...refs.currentPath, "properties", propName],
      propertyPath: [...refs.currentPath, "properties", propName]
    });
    if (parsedDef === void 0) {
      continue;
    }
    result.properties[propName] = parsedDef;
    if (!propOptional) {
      required.push(propName);
    }
  }
  if (required.length) {
    result.required = required;
  }
  const additionalProperties = decideAdditionalProperties(def, refs);
  if (additionalProperties !== void 0) {
    result.additionalProperties = additionalProperties;
  }
  return result;
}
function decideAdditionalProperties(def, refs) {
  if (def.catchall._def.typeName !== "ZodNever") {
    return parseDef(def.catchall._def, {
      ...refs,
      currentPath: [...refs.currentPath, "additionalProperties"]
    });
  }
  switch (def.unknownKeys) {
    case "passthrough":
      return refs.allowedAdditionalProperties;
    case "strict":
      return refs.rejectedAdditionalProperties;
    case "strip":
      return refs.removeAdditionalStrategy === "strict" ? refs.allowedAdditionalProperties : refs.rejectedAdditionalProperties;
  }
}
function safeIsOptional(schema) {
  try {
    return schema.isOptional();
  } catch {
    return true;
  }
}

// node_modules/zod-to-json-schema/dist/esm/parsers/optional.js
var parseOptionalDef = (def, refs) => {
  if (refs.currentPath.toString() === refs.propertyPath?.toString()) {
    return parseDef(def.innerType._def, refs);
  }
  const innerSchema = parseDef(def.innerType._def, {
    ...refs,
    currentPath: [...refs.currentPath, "anyOf", "1"]
  });
  return innerSchema ? {
    anyOf: [
      {
        not: parseAnyDef(refs)
      },
      innerSchema
    ]
  } : parseAnyDef(refs);
};

// node_modules/zod-to-json-schema/dist/esm/parsers/pipeline.js
var parsePipelineDef = (def, refs) => {
  if (refs.pipeStrategy === "input") {
    return parseDef(def.in._def, refs);
  } else if (refs.pipeStrategy === "output") {
    return parseDef(def.out._def, refs);
  }
  const a = parseDef(def.in._def, {
    ...refs,
    currentPath: [...refs.currentPath, "allOf", "0"]
  });
  const b = parseDef(def.out._def, {
    ...refs,
    currentPath: [...refs.currentPath, "allOf", a ? "1" : "0"]
  });
  return {
    allOf: [a, b].filter((x) => x !== void 0)
  };
};

// node_modules/zod-to-json-schema/dist/esm/parsers/promise.js
function parsePromiseDef(def, refs) {
  return parseDef(def.type._def, refs);
}

// node_modules/zod-to-json-schema/dist/esm/parsers/set.js
function parseSetDef(def, refs) {
  const items = parseDef(def.valueType._def, {
    ...refs,
    currentPath: [...refs.currentPath, "items"]
  });
  const schema = {
    type: "array",
    uniqueItems: true,
    items
  };
  if (def.minSize) {
    setResponseValueAndErrors(schema, "minItems", def.minSize.value, def.minSize.message, refs);
  }
  if (def.maxSize) {
    setResponseValueAndErrors(schema, "maxItems", def.maxSize.value, def.maxSize.message, refs);
  }
  return schema;
}

// node_modules/zod-to-json-schema/dist/esm/parsers/tuple.js
function parseTupleDef(def, refs) {
  if (def.rest) {
    return {
      type: "array",
      minItems: def.items.length,
      items: def.items.map((x, i) => parseDef(x._def, {
        ...refs,
        currentPath: [...refs.currentPath, "items", `${i}`]
      })).reduce((acc, x) => x === void 0 ? acc : [...acc, x], []),
      additionalItems: parseDef(def.rest._def, {
        ...refs,
        currentPath: [...refs.currentPath, "additionalItems"]
      })
    };
  } else {
    return {
      type: "array",
      minItems: def.items.length,
      maxItems: def.items.length,
      items: def.items.map((x, i) => parseDef(x._def, {
        ...refs,
        currentPath: [...refs.currentPath, "items", `${i}`]
      })).reduce((acc, x) => x === void 0 ? acc : [...acc, x], [])
    };
  }
}

// node_modules/zod-to-json-schema/dist/esm/parsers/undefined.js
function parseUndefinedDef(refs) {
  return {
    not: parseAnyDef(refs)
  };
}

// node_modules/zod-to-json-schema/dist/esm/parsers/unknown.js
function parseUnknownDef(refs) {
  return parseAnyDef(refs);
}

// node_modules/zod-to-json-schema/dist/esm/parsers/readonly.js
var parseReadonlyDef = (def, refs) => {
  return parseDef(def.innerType._def, refs);
};

// node_modules/zod-to-json-schema/dist/esm/selectParser.js
var selectParser = (def, typeName, refs) => {
  switch (typeName) {
    case ZodFirstPartyTypeKind.ZodString:
      return parseStringDef(def, refs);
    case ZodFirstPartyTypeKind.ZodNumber:
      return parseNumberDef(def, refs);
    case ZodFirstPartyTypeKind.ZodObject:
      return parseObjectDef(def, refs);
    case ZodFirstPartyTypeKind.ZodBigInt:
      return parseBigintDef(def, refs);
    case ZodFirstPartyTypeKind.ZodBoolean:
      return parseBooleanDef();
    case ZodFirstPartyTypeKind.ZodDate:
      return parseDateDef(def, refs);
    case ZodFirstPartyTypeKind.ZodUndefined:
      return parseUndefinedDef(refs);
    case ZodFirstPartyTypeKind.ZodNull:
      return parseNullDef(refs);
    case ZodFirstPartyTypeKind.ZodArray:
      return parseArrayDef(def, refs);
    case ZodFirstPartyTypeKind.ZodUnion:
    case ZodFirstPartyTypeKind.ZodDiscriminatedUnion:
      return parseUnionDef(def, refs);
    case ZodFirstPartyTypeKind.ZodIntersection:
      return parseIntersectionDef(def, refs);
    case ZodFirstPartyTypeKind.ZodTuple:
      return parseTupleDef(def, refs);
    case ZodFirstPartyTypeKind.ZodRecord:
      return parseRecordDef(def, refs);
    case ZodFirstPartyTypeKind.ZodLiteral:
      return parseLiteralDef(def, refs);
    case ZodFirstPartyTypeKind.ZodEnum:
      return parseEnumDef(def);
    case ZodFirstPartyTypeKind.ZodNativeEnum:
      return parseNativeEnumDef(def);
    case ZodFirstPartyTypeKind.ZodNullable:
      return parseNullableDef(def, refs);
    case ZodFirstPartyTypeKind.ZodOptional:
      return parseOptionalDef(def, refs);
    case ZodFirstPartyTypeKind.ZodMap:
      return parseMapDef(def, refs);
    case ZodFirstPartyTypeKind.ZodSet:
      return parseSetDef(def, refs);
    case ZodFirstPartyTypeKind.ZodLazy:
      return () => def.getter()._def;
    case ZodFirstPartyTypeKind.ZodPromise:
      return parsePromiseDef(def, refs);
    case ZodFirstPartyTypeKind.ZodNaN:
    case ZodFirstPartyTypeKind.ZodNever:
      return parseNeverDef(refs);
    case ZodFirstPartyTypeKind.ZodEffects:
      return parseEffectsDef(def, refs);
    case ZodFirstPartyTypeKind.ZodAny:
      return parseAnyDef(refs);
    case ZodFirstPartyTypeKind.ZodUnknown:
      return parseUnknownDef(refs);
    case ZodFirstPartyTypeKind.ZodDefault:
      return parseDefaultDef(def, refs);
    case ZodFirstPartyTypeKind.ZodBranded:
      return parseBrandedDef(def, refs);
    case ZodFirstPartyTypeKind.ZodReadonly:
      return parseReadonlyDef(def, refs);
    case ZodFirstPartyTypeKind.ZodCatch:
      return parseCatchDef(def, refs);
    case ZodFirstPartyTypeKind.ZodPipeline:
      return parsePipelineDef(def, refs);
    case ZodFirstPartyTypeKind.ZodFunction:
    case ZodFirstPartyTypeKind.ZodVoid:
    case ZodFirstPartyTypeKind.ZodSymbol:
      return void 0;
    default:
      return /* @__PURE__ */ ((_) => void 0)(typeName);
  }
};

// node_modules/zod-to-json-schema/dist/esm/parseDef.js
function parseDef(def, refs, forceResolution = false) {
  const seenItem = refs.seen.get(def);
  if (refs.override) {
    const overrideResult = refs.override?.(def, refs, seenItem, forceResolution);
    if (overrideResult !== ignoreOverride) {
      return overrideResult;
    }
  }
  if (seenItem && !forceResolution) {
    const seenSchema = get$ref(seenItem, refs);
    if (seenSchema !== void 0) {
      return seenSchema;
    }
  }
  const newItem = { def, path: refs.currentPath, jsonSchema: void 0 };
  refs.seen.set(def, newItem);
  const jsonSchemaOrGetter = selectParser(def, def.typeName, refs);
  const jsonSchema = typeof jsonSchemaOrGetter === "function" ? parseDef(jsonSchemaOrGetter(), refs) : jsonSchemaOrGetter;
  if (jsonSchema) {
    addMeta(def, refs, jsonSchema);
  }
  if (refs.postProcess) {
    const postProcessResult = refs.postProcess(jsonSchema, def, refs);
    newItem.jsonSchema = jsonSchema;
    return postProcessResult;
  }
  newItem.jsonSchema = jsonSchema;
  return jsonSchema;
}
var get$ref = (item, refs) => {
  switch (refs.$refStrategy) {
    case "root":
      return { $ref: item.path.join("/") };
    case "relative":
      return { $ref: getRelativePath(refs.currentPath, item.path) };
    case "none":
    case "seen": {
      if (item.path.length < refs.currentPath.length && item.path.every((value, index) => refs.currentPath[index] === value)) {
        console.warn(`Recursive reference detected at ${refs.currentPath.join("/")}! Defaulting to any`);
        return parseAnyDef(refs);
      }
      return refs.$refStrategy === "seen" ? parseAnyDef(refs) : void 0;
    }
  }
};
var addMeta = (def, refs, jsonSchema) => {
  if (def.description) {
    jsonSchema.description = def.description;
    if (refs.markdownDescription) {
      jsonSchema.markdownDescription = def.description;
    }
  }
  return jsonSchema;
};

// node_modules/zod-to-json-schema/dist/esm/zodToJsonSchema.js
var zodToJsonSchema = (schema, options) => {
  const refs = getRefs(options);
  let definitions = typeof options === "object" && options.definitions ? Object.entries(options.definitions).reduce((acc, [name2, schema2]) => ({
    ...acc,
    [name2]: parseDef(schema2._def, {
      ...refs,
      currentPath: [...refs.basePath, refs.definitionPath, name2]
    }, true) ?? parseAnyDef(refs)
  }), {}) : void 0;
  const name = typeof options === "string" ? options : options?.nameStrategy === "title" ? void 0 : options?.name;
  const main = parseDef(schema._def, name === void 0 ? refs : {
    ...refs,
    currentPath: [...refs.basePath, refs.definitionPath, name]
  }, false) ?? parseAnyDef(refs);
  const title = typeof options === "object" && options.name !== void 0 && options.nameStrategy === "title" ? options.name : void 0;
  if (title !== void 0) {
    main.title = title;
  }
  if (refs.flags.hasReferencedOpenAiAnyType) {
    if (!definitions) {
      definitions = {};
    }
    if (!definitions[refs.openAiAnyTypeName]) {
      definitions[refs.openAiAnyTypeName] = {
        // Skipping "object" as no properties can be defined and additionalProperties must be "false"
        type: ["string", "number", "integer", "boolean", "array", "null"],
        items: {
          $ref: refs.$refStrategy === "relative" ? "1" : [
            ...refs.basePath,
            refs.definitionPath,
            refs.openAiAnyTypeName
          ].join("/")
        }
      };
    }
  }
  const combined = name === void 0 ? definitions ? {
    ...main,
    [refs.definitionPath]: definitions
  } : main : {
    $ref: [
      ...refs.$refStrategy === "relative" ? [] : refs.basePath,
      refs.definitionPath,
      name
    ].join("/"),
    [refs.definitionPath]: {
      ...definitions,
      [name]: main
    }
  };
  if (refs.target === "jsonSchema7") {
    combined.$schema = "http://json-schema.org/draft-07/schema#";
  } else if (refs.target === "jsonSchema2019-09" || refs.target === "openAi") {
    combined.$schema = "https://json-schema.org/draft/2019-09/schema#";
  }
  if (refs.target === "openAi" && ("anyOf" in combined || "oneOf" in combined || "allOf" in combined || "type" in combined && Array.isArray(combined.type))) {
    console.warn("Warning: OpenAI may not support schemas with unions as roots! Try wrapping it in an object property.");
  }
  return combined;
};

// node_modules/@modelcontextprotocol/sdk/dist/esm/server/completable.js
var McpZodTypeKind;
(function(McpZodTypeKind2) {
  McpZodTypeKind2["Completable"] = "McpCompletable";
})(McpZodTypeKind || (McpZodTypeKind = {}));
var Completable = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const data = ctx.data;
    return this._def.type._parse({
      data,
      path: ctx.path,
      parent: ctx
    });
  }
  unwrap() {
    return this._def.type;
  }
};
Completable.create = (type, params) => {
  return new Completable({
    type,
    typeName: McpZodTypeKind.Completable,
    complete: params.complete,
    ...processCreateParams2(params)
  });
};
function processCreateParams2(params) {
  if (!params)
    return {};
  const { errorMap: errorMap2, invalid_type_error, required_error, description } = params;
  if (errorMap2 && (invalid_type_error || required_error)) {
    throw new Error(`Can't use "invalid_type_error" or "required_error" in conjunction with custom error map.`);
  }
  if (errorMap2)
    return { errorMap: errorMap2, description };
  const customMap = (iss, ctx) => {
    var _a, _b;
    const { message } = params;
    if (iss.code === "invalid_enum_value") {
      return { message: message !== null && message !== void 0 ? message : ctx.defaultError };
    }
    if (typeof ctx.data === "undefined") {
      return { message: (_a = message !== null && message !== void 0 ? message : required_error) !== null && _a !== void 0 ? _a : ctx.defaultError };
    }
    if (iss.code !== "invalid_type")
      return { message: ctx.defaultError };
    return { message: (_b = message !== null && message !== void 0 ? message : invalid_type_error) !== null && _b !== void 0 ? _b : ctx.defaultError };
  };
  return { errorMap: customMap, description };
}

// node_modules/@modelcontextprotocol/sdk/dist/esm/server/mcp.js
var McpServer = class {
  constructor(serverInfo, options) {
    this._registeredResources = {};
    this._registeredResourceTemplates = {};
    this._registeredTools = {};
    this._registeredPrompts = {};
    this._toolHandlersInitialized = false;
    this._completionHandlerInitialized = false;
    this._resourceHandlersInitialized = false;
    this._promptHandlersInitialized = false;
    this.server = new Server(serverInfo, options);
  }
  /**
   * Attaches to the given transport, starts it, and starts listening for messages.
   *
   * The `server` object assumes ownership of the Transport, replacing any callbacks that have already been set, and expects that it is the only user of the Transport instance going forward.
   */
  async connect(transport) {
    return await this.server.connect(transport);
  }
  /**
   * Closes the connection.
   */
  async close() {
    await this.server.close();
  }
  setToolRequestHandlers() {
    if (this._toolHandlersInitialized) {
      return;
    }
    this.server.assertCanSetRequestHandler(ListToolsRequestSchema.shape.method.value);
    this.server.assertCanSetRequestHandler(CallToolRequestSchema.shape.method.value);
    this.server.registerCapabilities({
      tools: {
        listChanged: true
      }
    });
    this.server.setRequestHandler(ListToolsRequestSchema, () => ({
      tools: Object.entries(this._registeredTools).filter(([, tool]) => tool.enabled).map(([name, tool]) => {
        const toolDefinition = {
          name,
          title: tool.title,
          description: tool.description,
          inputSchema: tool.inputSchema ? zodToJsonSchema(tool.inputSchema, {
            strictUnions: true
          }) : EMPTY_OBJECT_JSON_SCHEMA,
          annotations: tool.annotations
        };
        if (tool.outputSchema) {
          toolDefinition.outputSchema = zodToJsonSchema(tool.outputSchema, { strictUnions: true });
        }
        return toolDefinition;
      })
    }));
    this.server.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
      const tool = this._registeredTools[request.params.name];
      if (!tool) {
        throw new McpError(ErrorCode.InvalidParams, `Tool ${request.params.name} not found`);
      }
      if (!tool.enabled) {
        throw new McpError(ErrorCode.InvalidParams, `Tool ${request.params.name} disabled`);
      }
      let result;
      if (tool.inputSchema) {
        const parseResult = await tool.inputSchema.safeParseAsync(request.params.arguments);
        if (!parseResult.success) {
          throw new McpError(ErrorCode.InvalidParams, `Invalid arguments for tool ${request.params.name}: ${parseResult.error.message}`);
        }
        const args = parseResult.data;
        const cb = tool.callback;
        try {
          result = await Promise.resolve(cb(args, extra));
        } catch (error) {
          result = {
            content: [
              {
                type: "text",
                text: error instanceof Error ? error.message : String(error)
              }
            ],
            isError: true
          };
        }
      } else {
        const cb = tool.callback;
        try {
          result = await Promise.resolve(cb(extra));
        } catch (error) {
          result = {
            content: [
              {
                type: "text",
                text: error instanceof Error ? error.message : String(error)
              }
            ],
            isError: true
          };
        }
      }
      if (tool.outputSchema && !result.isError) {
        if (!result.structuredContent) {
          throw new McpError(ErrorCode.InvalidParams, `Tool ${request.params.name} has an output schema but no structured content was provided`);
        }
        const parseResult = await tool.outputSchema.safeParseAsync(result.structuredContent);
        if (!parseResult.success) {
          throw new McpError(ErrorCode.InvalidParams, `Invalid structured content for tool ${request.params.name}: ${parseResult.error.message}`);
        }
      }
      return result;
    });
    this._toolHandlersInitialized = true;
  }
  setCompletionRequestHandler() {
    if (this._completionHandlerInitialized) {
      return;
    }
    this.server.assertCanSetRequestHandler(CompleteRequestSchema.shape.method.value);
    this.server.registerCapabilities({
      completions: {}
    });
    this.server.setRequestHandler(CompleteRequestSchema, async (request) => {
      switch (request.params.ref.type) {
        case "ref/prompt":
          return this.handlePromptCompletion(request, request.params.ref);
        case "ref/resource":
          return this.handleResourceCompletion(request, request.params.ref);
        default:
          throw new McpError(ErrorCode.InvalidParams, `Invalid completion reference: ${request.params.ref}`);
      }
    });
    this._completionHandlerInitialized = true;
  }
  async handlePromptCompletion(request, ref) {
    const prompt = this._registeredPrompts[ref.name];
    if (!prompt) {
      throw new McpError(ErrorCode.InvalidParams, `Prompt ${ref.name} not found`);
    }
    if (!prompt.enabled) {
      throw new McpError(ErrorCode.InvalidParams, `Prompt ${ref.name} disabled`);
    }
    if (!prompt.argsSchema) {
      return EMPTY_COMPLETION_RESULT;
    }
    const field = prompt.argsSchema.shape[request.params.argument.name];
    if (!(field instanceof Completable)) {
      return EMPTY_COMPLETION_RESULT;
    }
    const def = field._def;
    const suggestions = await def.complete(request.params.argument.value, request.params.context);
    return createCompletionResult(suggestions);
  }
  async handleResourceCompletion(request, ref) {
    const template = Object.values(this._registeredResourceTemplates).find((t) => t.resourceTemplate.uriTemplate.toString() === ref.uri);
    if (!template) {
      if (this._registeredResources[ref.uri]) {
        return EMPTY_COMPLETION_RESULT;
      }
      throw new McpError(ErrorCode.InvalidParams, `Resource template ${request.params.ref.uri} not found`);
    }
    const completer = template.resourceTemplate.completeCallback(request.params.argument.name);
    if (!completer) {
      return EMPTY_COMPLETION_RESULT;
    }
    const suggestions = await completer(request.params.argument.value, request.params.context);
    return createCompletionResult(suggestions);
  }
  setResourceRequestHandlers() {
    if (this._resourceHandlersInitialized) {
      return;
    }
    this.server.assertCanSetRequestHandler(ListResourcesRequestSchema.shape.method.value);
    this.server.assertCanSetRequestHandler(ListResourceTemplatesRequestSchema.shape.method.value);
    this.server.assertCanSetRequestHandler(ReadResourceRequestSchema.shape.method.value);
    this.server.registerCapabilities({
      resources: {
        listChanged: true
      }
    });
    this.server.setRequestHandler(ListResourcesRequestSchema, async (request, extra) => {
      const resources = Object.entries(this._registeredResources).filter(([_, resource]) => resource.enabled).map(([uri, resource]) => ({
        uri,
        name: resource.name,
        ...resource.metadata
      }));
      const templateResources = [];
      for (const template of Object.values(this._registeredResourceTemplates)) {
        if (!template.resourceTemplate.listCallback) {
          continue;
        }
        const result = await template.resourceTemplate.listCallback(extra);
        for (const resource of result.resources) {
          templateResources.push({
            ...template.metadata,
            // the defined resource metadata should override the template metadata if present
            ...resource
          });
        }
      }
      return { resources: [...resources, ...templateResources] };
    });
    this.server.setRequestHandler(ListResourceTemplatesRequestSchema, async () => {
      const resourceTemplates = Object.entries(this._registeredResourceTemplates).map(([name, template]) => ({
        name,
        uriTemplate: template.resourceTemplate.uriTemplate.toString(),
        ...template.metadata
      }));
      return { resourceTemplates };
    });
    this.server.setRequestHandler(ReadResourceRequestSchema, async (request, extra) => {
      const uri = new URL(request.params.uri);
      const resource = this._registeredResources[uri.toString()];
      if (resource) {
        if (!resource.enabled) {
          throw new McpError(ErrorCode.InvalidParams, `Resource ${uri} disabled`);
        }
        return resource.readCallback(uri, extra);
      }
      for (const template of Object.values(this._registeredResourceTemplates)) {
        const variables = template.resourceTemplate.uriTemplate.match(uri.toString());
        if (variables) {
          return template.readCallback(uri, variables, extra);
        }
      }
      throw new McpError(ErrorCode.InvalidParams, `Resource ${uri} not found`);
    });
    this.setCompletionRequestHandler();
    this._resourceHandlersInitialized = true;
  }
  setPromptRequestHandlers() {
    if (this._promptHandlersInitialized) {
      return;
    }
    this.server.assertCanSetRequestHandler(ListPromptsRequestSchema.shape.method.value);
    this.server.assertCanSetRequestHandler(GetPromptRequestSchema.shape.method.value);
    this.server.registerCapabilities({
      prompts: {
        listChanged: true
      }
    });
    this.server.setRequestHandler(ListPromptsRequestSchema, () => ({
      prompts: Object.entries(this._registeredPrompts).filter(([, prompt]) => prompt.enabled).map(([name, prompt]) => {
        return {
          name,
          title: prompt.title,
          description: prompt.description,
          arguments: prompt.argsSchema ? promptArgumentsFromSchema(prompt.argsSchema) : void 0
        };
      })
    }));
    this.server.setRequestHandler(GetPromptRequestSchema, async (request, extra) => {
      const prompt = this._registeredPrompts[request.params.name];
      if (!prompt) {
        throw new McpError(ErrorCode.InvalidParams, `Prompt ${request.params.name} not found`);
      }
      if (!prompt.enabled) {
        throw new McpError(ErrorCode.InvalidParams, `Prompt ${request.params.name} disabled`);
      }
      if (prompt.argsSchema) {
        const parseResult = await prompt.argsSchema.safeParseAsync(request.params.arguments);
        if (!parseResult.success) {
          throw new McpError(ErrorCode.InvalidParams, `Invalid arguments for prompt ${request.params.name}: ${parseResult.error.message}`);
        }
        const args = parseResult.data;
        const cb = prompt.callback;
        return await Promise.resolve(cb(args, extra));
      } else {
        const cb = prompt.callback;
        return await Promise.resolve(cb(extra));
      }
    });
    this.setCompletionRequestHandler();
    this._promptHandlersInitialized = true;
  }
  resource(name, uriOrTemplate, ...rest) {
    let metadata;
    if (typeof rest[0] === "object") {
      metadata = rest.shift();
    }
    const readCallback = rest[0];
    if (typeof uriOrTemplate === "string") {
      if (this._registeredResources[uriOrTemplate]) {
        throw new Error(`Resource ${uriOrTemplate} is already registered`);
      }
      const registeredResource = this._createRegisteredResource(name, void 0, uriOrTemplate, metadata, readCallback);
      this.setResourceRequestHandlers();
      this.sendResourceListChanged();
      return registeredResource;
    } else {
      if (this._registeredResourceTemplates[name]) {
        throw new Error(`Resource template ${name} is already registered`);
      }
      const registeredResourceTemplate = this._createRegisteredResourceTemplate(name, void 0, uriOrTemplate, metadata, readCallback);
      this.setResourceRequestHandlers();
      this.sendResourceListChanged();
      return registeredResourceTemplate;
    }
  }
  registerResource(name, uriOrTemplate, config, readCallback) {
    if (typeof uriOrTemplate === "string") {
      if (this._registeredResources[uriOrTemplate]) {
        throw new Error(`Resource ${uriOrTemplate} is already registered`);
      }
      const registeredResource = this._createRegisteredResource(name, config.title, uriOrTemplate, config, readCallback);
      this.setResourceRequestHandlers();
      this.sendResourceListChanged();
      return registeredResource;
    } else {
      if (this._registeredResourceTemplates[name]) {
        throw new Error(`Resource template ${name} is already registered`);
      }
      const registeredResourceTemplate = this._createRegisteredResourceTemplate(name, config.title, uriOrTemplate, config, readCallback);
      this.setResourceRequestHandlers();
      this.sendResourceListChanged();
      return registeredResourceTemplate;
    }
  }
  _createRegisteredResource(name, title, uri, metadata, readCallback) {
    const registeredResource = {
      name,
      title,
      metadata,
      readCallback,
      enabled: true,
      disable: () => registeredResource.update({ enabled: false }),
      enable: () => registeredResource.update({ enabled: true }),
      remove: () => registeredResource.update({ uri: null }),
      update: (updates) => {
        if (typeof updates.uri !== "undefined" && updates.uri !== uri) {
          delete this._registeredResources[uri];
          if (updates.uri)
            this._registeredResources[updates.uri] = registeredResource;
        }
        if (typeof updates.name !== "undefined")
          registeredResource.name = updates.name;
        if (typeof updates.title !== "undefined")
          registeredResource.title = updates.title;
        if (typeof updates.metadata !== "undefined")
          registeredResource.metadata = updates.metadata;
        if (typeof updates.callback !== "undefined")
          registeredResource.readCallback = updates.callback;
        if (typeof updates.enabled !== "undefined")
          registeredResource.enabled = updates.enabled;
        this.sendResourceListChanged();
      }
    };
    this._registeredResources[uri] = registeredResource;
    return registeredResource;
  }
  _createRegisteredResourceTemplate(name, title, template, metadata, readCallback) {
    const registeredResourceTemplate = {
      resourceTemplate: template,
      title,
      metadata,
      readCallback,
      enabled: true,
      disable: () => registeredResourceTemplate.update({ enabled: false }),
      enable: () => registeredResourceTemplate.update({ enabled: true }),
      remove: () => registeredResourceTemplate.update({ name: null }),
      update: (updates) => {
        if (typeof updates.name !== "undefined" && updates.name !== name) {
          delete this._registeredResourceTemplates[name];
          if (updates.name)
            this._registeredResourceTemplates[updates.name] = registeredResourceTemplate;
        }
        if (typeof updates.title !== "undefined")
          registeredResourceTemplate.title = updates.title;
        if (typeof updates.template !== "undefined")
          registeredResourceTemplate.resourceTemplate = updates.template;
        if (typeof updates.metadata !== "undefined")
          registeredResourceTemplate.metadata = updates.metadata;
        if (typeof updates.callback !== "undefined")
          registeredResourceTemplate.readCallback = updates.callback;
        if (typeof updates.enabled !== "undefined")
          registeredResourceTemplate.enabled = updates.enabled;
        this.sendResourceListChanged();
      }
    };
    this._registeredResourceTemplates[name] = registeredResourceTemplate;
    return registeredResourceTemplate;
  }
  _createRegisteredPrompt(name, title, description, argsSchema, callback) {
    const registeredPrompt = {
      title,
      description,
      argsSchema: argsSchema === void 0 ? void 0 : external_exports.object(argsSchema),
      callback,
      enabled: true,
      disable: () => registeredPrompt.update({ enabled: false }),
      enable: () => registeredPrompt.update({ enabled: true }),
      remove: () => registeredPrompt.update({ name: null }),
      update: (updates) => {
        if (typeof updates.name !== "undefined" && updates.name !== name) {
          delete this._registeredPrompts[name];
          if (updates.name)
            this._registeredPrompts[updates.name] = registeredPrompt;
        }
        if (typeof updates.title !== "undefined")
          registeredPrompt.title = updates.title;
        if (typeof updates.description !== "undefined")
          registeredPrompt.description = updates.description;
        if (typeof updates.argsSchema !== "undefined")
          registeredPrompt.argsSchema = external_exports.object(updates.argsSchema);
        if (typeof updates.callback !== "undefined")
          registeredPrompt.callback = updates.callback;
        if (typeof updates.enabled !== "undefined")
          registeredPrompt.enabled = updates.enabled;
        this.sendPromptListChanged();
      }
    };
    this._registeredPrompts[name] = registeredPrompt;
    return registeredPrompt;
  }
  _createRegisteredTool(name, title, description, inputSchema, outputSchema, annotations, callback) {
    const registeredTool = {
      title,
      description,
      inputSchema: inputSchema === void 0 ? void 0 : external_exports.object(inputSchema),
      outputSchema: outputSchema === void 0 ? void 0 : external_exports.object(outputSchema),
      annotations,
      callback,
      enabled: true,
      disable: () => registeredTool.update({ enabled: false }),
      enable: () => registeredTool.update({ enabled: true }),
      remove: () => registeredTool.update({ name: null }),
      update: (updates) => {
        if (typeof updates.name !== "undefined" && updates.name !== name) {
          delete this._registeredTools[name];
          if (updates.name)
            this._registeredTools[updates.name] = registeredTool;
        }
        if (typeof updates.title !== "undefined")
          registeredTool.title = updates.title;
        if (typeof updates.description !== "undefined")
          registeredTool.description = updates.description;
        if (typeof updates.paramsSchema !== "undefined")
          registeredTool.inputSchema = external_exports.object(updates.paramsSchema);
        if (typeof updates.callback !== "undefined")
          registeredTool.callback = updates.callback;
        if (typeof updates.annotations !== "undefined")
          registeredTool.annotations = updates.annotations;
        if (typeof updates.enabled !== "undefined")
          registeredTool.enabled = updates.enabled;
        this.sendToolListChanged();
      }
    };
    this._registeredTools[name] = registeredTool;
    this.setToolRequestHandlers();
    this.sendToolListChanged();
    return registeredTool;
  }
  /**
   * tool() implementation. Parses arguments passed to overrides defined above.
   */
  tool(name, ...rest) {
    if (this._registeredTools[name]) {
      throw new Error(`Tool ${name} is already registered`);
    }
    let description;
    let inputSchema;
    let outputSchema;
    let annotations;
    if (typeof rest[0] === "string") {
      description = rest.shift();
    }
    if (rest.length > 1) {
      const firstArg = rest[0];
      if (isZodRawShape(firstArg)) {
        inputSchema = rest.shift();
        if (rest.length > 1 && typeof rest[0] === "object" && rest[0] !== null && !isZodRawShape(rest[0])) {
          annotations = rest.shift();
        }
      } else if (typeof firstArg === "object" && firstArg !== null) {
        annotations = rest.shift();
      }
    }
    const callback = rest[0];
    return this._createRegisteredTool(name, void 0, description, inputSchema, outputSchema, annotations, callback);
  }
  /**
   * Registers a tool with a config object and callback.
   */
  registerTool(name, config, cb) {
    if (this._registeredTools[name]) {
      throw new Error(`Tool ${name} is already registered`);
    }
    const { title, description, inputSchema, outputSchema, annotations } = config;
    return this._createRegisteredTool(name, title, description, inputSchema, outputSchema, annotations, cb);
  }
  prompt(name, ...rest) {
    if (this._registeredPrompts[name]) {
      throw new Error(`Prompt ${name} is already registered`);
    }
    let description;
    if (typeof rest[0] === "string") {
      description = rest.shift();
    }
    let argsSchema;
    if (rest.length > 1) {
      argsSchema = rest.shift();
    }
    const cb = rest[0];
    const registeredPrompt = this._createRegisteredPrompt(name, void 0, description, argsSchema, cb);
    this.setPromptRequestHandlers();
    this.sendPromptListChanged();
    return registeredPrompt;
  }
  /**
   * Registers a prompt with a config object and callback.
   */
  registerPrompt(name, config, cb) {
    if (this._registeredPrompts[name]) {
      throw new Error(`Prompt ${name} is already registered`);
    }
    const { title, description, argsSchema } = config;
    const registeredPrompt = this._createRegisteredPrompt(name, title, description, argsSchema, cb);
    this.setPromptRequestHandlers();
    this.sendPromptListChanged();
    return registeredPrompt;
  }
  /**
   * Checks if the server is connected to a transport.
   * @returns True if the server is connected
   */
  isConnected() {
    return this.server.transport !== void 0;
  }
  /**
   * Sends a resource list changed event to the client, if connected.
   */
  sendResourceListChanged() {
    if (this.isConnected()) {
      this.server.sendResourceListChanged();
    }
  }
  /**
   * Sends a tool list changed event to the client, if connected.
   */
  sendToolListChanged() {
    if (this.isConnected()) {
      this.server.sendToolListChanged();
    }
  }
  /**
   * Sends a prompt list changed event to the client, if connected.
   */
  sendPromptListChanged() {
    if (this.isConnected()) {
      this.server.sendPromptListChanged();
    }
  }
};
var EMPTY_OBJECT_JSON_SCHEMA = {
  type: "object",
  properties: {}
};
function isZodRawShape(obj) {
  if (typeof obj !== "object" || obj === null)
    return false;
  const isEmptyObject = Object.keys(obj).length === 0;
  return isEmptyObject || Object.values(obj).some(isZodTypeLike);
}
function isZodTypeLike(value) {
  return value !== null && typeof value === "object" && "parse" in value && typeof value.parse === "function" && "safeParse" in value && typeof value.safeParse === "function";
}
function promptArgumentsFromSchema(schema) {
  return Object.entries(schema.shape).map(([name, field]) => ({
    name,
    description: field.description,
    required: !field.isOptional()
  }));
}
function createCompletionResult(suggestions) {
  return {
    completion: {
      values: suggestions.slice(0, 100),
      total: suggestions.length,
      hasMore: suggestions.length > 100
    }
  };
}
var EMPTY_COMPLETION_RESULT = {
  completion: {
    values: [],
    hasMore: false
  }
};

// node_modules/@modelcontextprotocol/sdk/dist/esm/server/stdio.js
import process2 from "node:process";

// node_modules/@modelcontextprotocol/sdk/dist/esm/shared/stdio.js
var ReadBuffer = class {
  append(chunk) {
    this._buffer = this._buffer ? Buffer.concat([this._buffer, chunk]) : chunk;
  }
  readMessage() {
    if (!this._buffer) {
      return null;
    }
    const index = this._buffer.indexOf("\n");
    if (index === -1) {
      return null;
    }
    const line = this._buffer.toString("utf8", 0, index).replace(/\r$/, "");
    this._buffer = this._buffer.subarray(index + 1);
    return deserializeMessage(line);
  }
  clear() {
    this._buffer = void 0;
  }
};
function deserializeMessage(line) {
  return JSONRPCMessageSchema.parse(JSON.parse(line));
}
function serializeMessage(message) {
  return JSON.stringify(message) + "\n";
}

// node_modules/@modelcontextprotocol/sdk/dist/esm/server/stdio.js
var StdioServerTransport = class {
  constructor(_stdin = process2.stdin, _stdout = process2.stdout) {
    this._stdin = _stdin;
    this._stdout = _stdout;
    this._readBuffer = new ReadBuffer();
    this._started = false;
    this._ondata = (chunk) => {
      this._readBuffer.append(chunk);
      this.processReadBuffer();
    };
    this._onerror = (error) => {
      var _a;
      (_a = this.onerror) === null || _a === void 0 ? void 0 : _a.call(this, error);
    };
  }
  /**
   * Starts listening for messages on stdin.
   */
  async start() {
    if (this._started) {
      throw new Error("StdioServerTransport already started! If using Server class, note that connect() calls start() automatically.");
    }
    this._started = true;
    this._stdin.on("data", this._ondata);
    this._stdin.on("error", this._onerror);
  }
  processReadBuffer() {
    var _a, _b;
    while (true) {
      try {
        const message = this._readBuffer.readMessage();
        if (message === null) {
          break;
        }
        (_a = this.onmessage) === null || _a === void 0 ? void 0 : _a.call(this, message);
      } catch (error) {
        (_b = this.onerror) === null || _b === void 0 ? void 0 : _b.call(this, error);
      }
    }
  }
  async close() {
    var _a;
    this._stdin.off("data", this._ondata);
    this._stdin.off("error", this._onerror);
    const remainingDataListeners = this._stdin.listenerCount("data");
    if (remainingDataListeners === 0) {
      this._stdin.pause();
    }
    this._readBuffer.clear();
    (_a = this.onclose) === null || _a === void 0 ? void 0 : _a.call(this);
  }
  send(message) {
    return new Promise((resolve2) => {
      const json = serializeMessage(message);
      if (this._stdout.write(json)) {
        resolve2();
      } else {
        this._stdout.once("drain", resolve2);
      }
    });
  }
};

// server.mjs
import { readFileSync as readFileSync3, existsSync as existsSync3, writeFileSync as writeFileSync2, mkdirSync as mkdirSync2, statSync as statSync2 } from "node:fs";
import { homedir as homedir3 } from "node:os";
import { join as join3, extname, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

// ../tools/content.js
var COMPANY = { name: "\u682A\u5F0F\u4F1A\u793EST\u30CF\u30A6\u30B8\u30F3\u30B0", name_en: "ST Housing Co., Ltd.", zip: "\u3012169-0075", address: "\u6771\u4EAC\u90FD\u65B0\u5BBF\u533A\u9AD8\u7530\u99AC\u58341-17-18 ST\u9AD8\u7530\u99AC\u5834\u30D3\u30EB7F", address_en: "ST Takadanobaba Bldg. 7F, 1-17-18 Takadanobaba, Shinjuku-ku, Tokyo 169-0075", tel: "03-5286-6606", license: "" };
var LEGAL = `\u53D6\u5F15\u614B\u69D8\uFF1A\u4EF2\u4ECB \uFF5C ${COMPANY.name}${COMPANY.license ? " " + COMPANY.license : ""} \uFF5C ${COMPANY.address} \uFF5C TEL ${COMPANY.tel}`;
var LEGAL_SHORT = `\u4EF2\u4ECB:ST\u30CF\u30A6\u30B8\u30F3\u30B0${COMPANY.license ? " " + COMPANY.license : ""}`;
var SHOW_LEGAL = false;
var legalShort = () => SHOW_LEGAL ? LEGAL_SHORT : "";
var MORE_VI = "\u{1F449} Ngo\xE0i ra c\xF2n nhi\u1EC1u c\u0103n kh\xE1c, h\xE3y inbox tr\u1EF1c ti\u1EBFp m\xECnh \u0111\u1EC3 \u0111\u01B0\u1EE3c t\u01B0 v\u1EA5n nh\xE9. Khu v\u1EF1c Kanto (Tokyo \xB7 Saitama \xB7 Chiba \xB7 Kanagawa) \u{1F3E0}";
var MORE_EN = "\u{1F449} Not quite the one? Tell me your area, budget and move-in date. Many more homes across Tokyo, Saitama, Chiba and Kanagawa.";
var AGENT = { name: "Nguy\u1EC5n Th\xE0nh Long", web: "baryuu.com", zalo: "+81 70-9079-3076", phone: "070-9079-3076", messenger: "m.me/japanhomesupport.jp", brand: "Japan Home Support" };
var WEB = "https://baryuu.com";
var PAGE_URL = "https://www.facebook.com/japanhomesupport.jp";
var GROUP_URL = "https://www.facebook.com/groups/thuenhanhatban.jhs";
var SUPABASE_URL = "https://tuonjcaakedziblemgas.supabase.co";
var APP_URL = "https://app.baryuu.com";
var photoUrl = (path) => /^(https?:|data:)/.test(path) ? path : `${SUPABASE_URL}/storage/v1/object/public/photos/${path}`;
var pad = (n) => String(n).padStart(2, "0");
var iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
var today = () => iso(/* @__PURE__ */ new Date());
var daysUntil = (s) => Math.round((/* @__PURE__ */ new Date(s + "T00:00:00") - /* @__PURE__ */ new Date(today() + "T00:00:00")) / 864e5);
var fmtDate = (s) => s ? (/* @__PURE__ */ new Date(String(s).slice(0, 10) + "T00:00:00")).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
var man = (n) => (Math.round(n / 1e3) / 10).toLocaleString("vi-VN") + " man";
var isLeopalace = (p) => /leopalace21\.com/i.test(p.source_url || "") || /レオ(?:パレス|ネクスト)/.test(p.title || "");
var campCache = /* @__PURE__ */ new WeakMap();
function leoCampaign(p) {
  if (!p || typeof p !== "object") return { text: "", double: false, freeMonths: 0, rei0: false };
  const hit = campCache.get(p);
  if (hit && hit.src === p.source_text) return hit.v;
  const t = String(p.source_text || "").normalize("NFKC").replace(/\s+/g, " ");
  const text = ((t.match(/キャンペーン\s*(.{1,90}?)\s*(?:お申し込み|お問い合わせ|$)/) || [])[1] || "").trim();
  const n = +((text.match(/(\d)\s*[ヵヶカケか]月\s*(?:分)?\s*(?:家賃)?\s*無料/) || [])[1] || 0);
  const v = { text, double: /ダブル割/.test(text), freeMonths: n || (/フリーレント|家賃無料/.test(text) ? 1 : 0), rei0: /ダブル割|礼金\s*(?:0|ゼロ|なし|不要)/.test(text) || p.rei !== null && p.rei !== void 0 && p.rei !== "" && +p.rei === 0 };
  campCache.set(p, { src: p.source_text, v });
  return v;
}
var monthlyRent = (p) => (+p.rent || 0) + (+p.kanri || 0) + (+p.monthly_extra || 0);
function initialCost(p) {
  const r = +p.rent || 0, m = monthlyRent(p);
  const zero = !!p.zero_initial;
  const plan0 = !!p.landlord_zero_plan;
  const leo = isLeopalace(p);
  const rate = leo ? 0 : p.broker_fee_rate == null || p.broker_fee_rate === "" ? 1.1 : Math.max(0, +p.broker_fee_rate);
  const items = [
    ["Ti\u1EC1n c\u1ECDc \u6577\u91D1", zero || plan0 ? 0 : r * (+p.shiki || 0)],
    ["Ti\u1EC1n l\u1EC5 \u793C\u91D1", zero || plan0 ? 0 : r * (+p.rei || 0)],
    ["Ph\xED m\xF4i gi\u1EDBi \u4EF2\u4ECB\u624B\u6570\u6599", r * rate],
    ["Ti\u1EC1n nh\xE0 th\xE1ng \u0111\u1EA7u \u524D\u5BB6\u8CC3", plan0 ? 0 : m],
    ["B\u1EA3o l\xE3nh \u4FDD\u8A3C\u4F1A\u793E (~50%)", plan0 ? 0 : m * 0.5],
    ["B\u1EA3o hi\u1EC3m + thay kho\xE1", plan0 ? 0 : 4e4]
  ].filter((i) => i[1] > 0);
  return { items, total: items.reduce((a, i) => a + i[1], 0) };
}
function dealScore(p) {
  if (!p || p.kind === "buy" || !+p.rent) return { score: -999, tier: "", initial: 0 };
  const ad = Math.min(+p.ad_months || 0, 5);
  const m = monthlyRent(p) || 1, ic = initialCost(p).total, icMonths = ic / m;
  const zero = !!p.zero_initial || !!p.landlord_zero_plan;
  let s = ad * 12;
  s += zero ? 30 : icMonths <= 2 ? 22 : icMonths <= 3 ? 15 : icMonths <= 4 ? 8 : 0;
  s += p.foreigner_ok === true ? 10 : p.foreigner_ok === false ? -30 : 3;
  s += (p.photos || []).length ? 4 : 0;
  s += isStale(p) ? -8 : p.confirmed_at ? 6 : 0;
  if (!p.available) s -= 100;
  const tier = !p.available ? "" : ad >= 3 && (zero || icMonths <= 3) ? "hot" : ad >= 2 || zero ? "good" : "";
  return { score: Math.round(s), tier, initial: Math.round(ic) };
}
var dealCmp = (a, b) => {
  const x = dealScore(a), y = dealScore(b);
  return y.score - x.score || (+b.ad_months || 0) - (+a.ad_months || 0) || x.initial - y.initial;
};
var canPost = (p) => !!p.ad_allowed && !!p.available && !isStale(p) && !isExpired(p) && p.kind !== "buy" && isKanto(p);
var KANTO_PREFS = { "\u6771\u4EAC\u90FD": "Tokyo", "\u57FC\u7389\u770C": "Saitama", "\u5343\u8449\u770C": "Chiba", "\u795E\u5948\u5DDD\u770C": "Kanagawa" };
var prefJaOf = (p) => (String(p.address || "").match(/(東京都|北海道|大阪府|京都府|神奈川県|和歌山県|鹿児島県|[^\s\d0-9〒]{2,3}県)/) || [])[1] || "";
var isKanto = (p) => {
  const k = prefJaOf(p);
  return !k || k in KANTO_PREFS;
};
var prefEn = (p) => KANTO_PREFS[prefJaOf(p)] || "";
var STALE_DAYS = 7;
var ageDays = (p) => p.confirmed_at ? Math.floor((Date.now() - /* @__PURE__ */ new Date(String(p.confirmed_at).slice(0, 10) + "T00:00:00")) / 864e5) : 999;
var isStale = (p) => !!p.available && ageDays(p) > STALE_DAYS;
var EXPIRE_DAYS = 14;
var dayMs = (v) => v ? Date.parse(String(v).slice(0, 10) + "T00:00:00") || 0 : 0;
var sawIt = (p) => p.checked_at && !/cần đăng nhập|Không mở được|thử lại/.test(p.check_note || "");
var seenDays = (p) => {
  const t = Math.max(dayMs(p.confirmed_at), sawIt(p) ? dayMs(p.checked_at) : 0, dayMs(p.created_at));
  return t ? Math.floor((Date.now() - t) / 864e5) : 999;
};
var isExpired = (p) => !!p.available && seenDays(p) > EXPIRE_DAYS;
var isRunning = (p) => !!p.confirmed_at || !!p.web_published || !!(p.photos || []).length;
var STATIONS = { ikebukuro: "\u6C60\u888B", shinjuku: "\u65B0\u5BBF", shibuya: "\u6E0B\u8C37", ueno: "\u4E0A\u91CE", akihabara: "\u79CB\u8449\u539F", takadanobaba: "\u9AD8\u7530\u99AC\u5834", shinokubo: "\u65B0\u5927\u4E45\u4FDD", okubo: "\u5927\u4E45\u4FDD", nakano: "\u4E2D\u91CE", kichijoji: "\u5409\u7965\u5BFA", ogikubo: "\u837B\u7AAA", nishiogikubo: "\u897F\u837B\u7AAA", asagaya: "\u963F\u4F50\u30F6\u8C37", koenji: "\u9AD8\u5186\u5BFA", oji: "\u738B\u5B50", akabane: "\u8D64\u7FBD", itabashi: "\u677F\u6A4B", nerima: "\u7DF4\u99AC", kitasenju: "\u5317\u5343\u4F4F", kinshicho: "\u9326\u7CF8\u753A", kameido: "\u4E80\u6238", kasai: "\u845B\u897F", nishikasai: "\u897F\u845B\u897F", funabashi: "\u8239\u6A4B", nishifunabashi: "\u897F\u8239\u6A4B", ichikawa: "\u5E02\u5DDD", matsudo: "\u677E\u6238", kashiwa: "\u67CF", kawaguchi: "\u5DDD\u53E3", nishikawaguchi: "\u897F\u5DDD\u53E3", warabi: "\u8568", omiya: "\u5927\u5BAE", urawa: "\u6D66\u548C", minamiurawa: "\u5357\u6D66\u548C", musashiurawa: "\u6B66\u8535\u6D66\u548C", kawagoe: "\u5DDD\u8D8A", tokorozawa: "\u6240\u6CA2", shintokorozawa: "\u65B0\u6240\u6CA2", higashikurume: "\u6771\u4E45\u7559\u7C73", hibarigaoka: "\u3072\u3070\u308A\u30F6\u4E18", kiyose: "\u6E05\u702C", akitsu: "\u79CB\u6D25", tanashi: "\u7530\u7121", shakujikoen: "\u77F3\u795E\u4E95\u516C\u5712", oizumigakuen: "\u5927\u6CC9\u5B66\u5712", kawasaki: "\u5DDD\u5D0E", yokohama: "\u6A2A\u6D5C", shinyokohama: "\u65B0\u6A2A\u6D5C", shinagawa: "\u54C1\u5DDD", gotanda: "\u4E94\u53CD\u7530", osaki: "\u5927\u5D0E", meguro: "\u76EE\u9ED2", ebisu: "\u6075\u6BD4\u5BFF", tamachi: "\u7530\u753A", hamamatsucho: "\u6D5C\u677E\u753A", shimbashi: "\u65B0\u6A4B", tokyo: "\u6771\u4EAC", kanda: "\u795E\u7530", asakusa: "\u6D45\u8349", ryogoku: "\u4E21\u56FD", oshiage: "\u62BC\u4E0A", machida: "\u753A\u7530", hachioji: "\u516B\u738B\u5B50", tachikawa: "\u7ACB\u5DDD", kokubunji: "\u56FD\u5206\u5BFA", kunitachi: "\u56FD\u7ACB", nishikokubunji: "\u897F\u56FD\u5206\u5BFA", musashisakai: "\u6B66\u8535\u5883", musashikoganei: "\u6B66\u8535\u5C0F\u91D1\u4E95", higashikoganei: "\u6771\u5C0F\u91D1\u4E95", mitaka: "\u4E09\u9DF9", chofu: "\u8ABF\u5E03", fuchu: "\u5E9C\u4E2D", chiba: "\u5343\u8449", gyotoku: "\u884C\u5FB3", urayasu: "\u6D66\u5B89", shinurayasu: "\u65B0\u6D66\u5B89", toda: "\u6238\u7530", todakoen: "\u6238\u7530\u516C\u5712", kitatoda: "\u5317\u6238\u7530", sugamo: "\u5DE3\u9D28", komagome: "\u99D2\u8FBC", nippori: "\u65E5\u66AE\u91CC", otsuka: "\u5927\u585A", mejiro: "\u76EE\u767D", ichigaya: "\u5E02\u30F6\u8C37", iidabashi: "\u98EF\u7530\u6A4B", yotsuya: "\u56DB\u30C4\u8C37", yoyogi: "\u4EE3\u3005\u6728", harajuku: "\u539F\u5BBF", kamata: "\u84B2\u7530", omori: "\u5927\u68EE", oimachi: "\u5927\u4E95\u753A", kitaakabane: "\u5317\u8D64\u7FBD", jujo: "\u5341\u6761", tabata: "\u7530\u7AEF", minamisenju: "\u5357\u5343\u4F4F", kitasando: "\u5317\u53C2\u9053", nishinippori: "\u897F\u65E5\u66AE\u91CC", higashijujo: "\u6771\u5341\u6761", ogiohashi: "\u6247\u5927\u6A4B", koya: "\u9AD8\u91CE", keiseitakasago: "\u4EAC\u6210\u9AD8\u7802", aoto: "\u9752\u7825", keiseitateishi: "\u4EAC\u6210\u7ACB\u77F3", ayase: "\u7DBE\u702C", kitaayase: "\u5317\u7DBE\u702C", takenotsuka: "\u7AF9\u30CE\u585A", soka: "\u8349\u52A0", yashio: "\u516B\u6F6E", misato: "\u4E09\u90F7", hatogaya: "\u9CE9\u30F6\u8C37", minamihatogaya: "\u5357\u9CE9\u30F6\u8C37", rokucho: "\u516D\u753A", seijogakuenmae: "\u6210\u57CE\u5B66\u5712\u524D", noborito: "\u767B\u6238", hiyoshi: "\u65E5\u5409", tsunashima: "\u7DB1\u5CF6", motosumiyoshi: "\u5143\u4F4F\u5409", musashikosugi: "\u6B66\u8535\u5C0F\u6749", futakotamagawa: "\u4E8C\u5B50\u7389\u5DDD", sangenjaya: "\u4E09\u8ED2\u8336\u5C4B", shimokitazawa: "\u4E0B\u5317\u6CA2", meidaimae: "\u660E\u5927\u524D", sasazuka: "\u7B39\u585A", nakameguro: "\u4E2D\u76EE\u9ED2", jiyugaoka: "\u81EA\u7531\u304C\u4E18", chikatetsuakatsuka: "\u5730\u4E0B\u9244\u8D64\u585A", narimasu: "\u6210\u5897", wakoshi: "\u548C\u5149\u5E02", asakadai: "\u671D\u971E\u53F0", shiki: "\u5FD7\u6728", tameikesanno: "\u6E9C\u6C60\u5C71\u738B", roppongi: "\u516D\u672C\u6728", akasaka: "\u8D64\u5742", akasakamitsuke: "\u8D64\u5742\u898B\u9644", nagatacho: "\u6C38\u7530\u753A", toranomon: "\u864E\u30CE\u9580", otemachi: "\u5927\u624B\u753A", nihombashi: "\u65E5\u672C\u6A4B", kudanshita: "\u4E5D\u6BB5\u4E0B", waseda: "\u65E9\u7A32\u7530", nishiwaseda: "\u897F\u65E9\u7A32\u7530", nakanosakaue: "\u4E2D\u91CE\u5742\u4E0A", shinnakano: "\u65B0\u4E2D\u91CE", shinkoenji: "\u65B0\u9AD8\u5186\u5BFA", minamiasagaya: "\u5357\u963F\u4F50\u30F6\u8C37", toyocho: "\u6771\u967D\u753A", kiba: "\u6728\u5834", monzennakacho: "\u9580\u524D\u4EF2\u753A", kayabacho: "\u8305\u5834\u753A", tsudanuma: "\u6D25\u7530\u6CBC", motoyawata: "\u672C\u516B\u5E61", tsurumi: "\u9DB4\u898B", sakuragicho: "\u685C\u6728\u753A", hanedaairport: "\u7FBD\u7530\u7A7A\u6E2F\u7B2C1\u30FB\u7B2C2\u30BF\u30FC\u30DF\u30CA\u30EB", hanedaterminal1: "\u7FBD\u7530\u7A7A\u6E2F\u7B2C1\u30BF\u30FC\u30DF\u30CA\u30EB", hanedaterminal2: "\u7FBD\u7530\u7A7A\u6E2F\u7B2C2\u30BF\u30FC\u30DF\u30CA\u30EB", hanedaterminal3: "\u7FBD\u7530\u7A7A\u6E2F\u7B2C3\u30BF\u30FC\u30DF\u30CA\u30EB", hanedainternational: "\u7FBD\u7530\u7A7A\u6E2F\u7B2C3\u30BF\u30FC\u30DF\u30CA\u30EB", haneda: "\u7FBD\u7530\u7A7A\u6E2F\u7B2C1\u30FB\u7B2C2\u30BF\u30FC\u30DF\u30CA\u30EB", saitama: "\u57FC\u7389", kanagawa: "\u795E\u5948\u5DDD", osaka: "\u5927\u962A", nagoya: "\u540D\u53E4\u5C4B" };
var STATION_ROMA = Object.fromEntries(Object.entries(STATIONS).map(([r, k]) => [k, r]));
var stationVi = (p) => {
  const k = (p.station || "").replace(/駅$/, ""), r = (p.station_roma || "").trim() || STATION_ROMA[k];
  return r ? `${r[0].toUpperCase()}${r.slice(1).toLowerCase()} (${k})` : k;
};
var stationRoma = (p) => {
  if (p.station_roma && p.station_roma.trim()) return p.station_roma.trim().toUpperCase();
  const k = (p.station || "").replace(/駅$/, ""), r = STATION_ROMA[k];
  return r ? r.toUpperCase() : k;
};
var areaOf = (p) => String(p.address || "").replace(/[0-9０-９][0-9０-９−－‐ー\-丁目番地号の\s]*$/, "").trim();
function hookVi(p) {
  const st = stationVi(p) ? stationVi(p).split(" (")[0] : "";
  const near = st ? ` g\u1EA7n ga ${st}` : "";
  if (p.kind === "buy") return `\u{1F3E1} Nh\xE0 b\xE1n${near} \xB7 ${man(p.price || 0)} \u2014 t\u01B0 v\u1EA5n vay mua nh\xE0 cho ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i b\u1EB1ng ti\u1EBFng Vi\u1EC7t`;
  if (p.zero_initial && p.furnished) return `\u{1F525} 0 c\u1ECDc 0 l\u1EC5, c\xF3 s\u1EB5n \u0111\u1ED3 \u2014 x\xE1ch vali v\xE0o \u1EDF lu\xF4n${near}!`;
  if (p.zero_initial) return `\u{1F525} C\u0103n 0 \u5186 \u0111\u1EA7u v\xE0o${near}: kh\xF4ng c\u1ECDc, kh\xF4ng l\u1EC5, v\xE0o nh\xE0 nh\u1EB9 nh\xE0ng h\u01A1n h\u1EB3n!`;
  if (p.furnished) return `\u{1F9F3} Nh\xE0 c\xF3 s\u1EB5n gi\u01B0\u1EDDng, t\u1EE7 l\u1EA1nh, m\xE1y gi\u1EB7t${near} \u2014 m\u1EDBi sang Nh\u1EADt c\u0169ng v\xE0o \u1EDF \u0111\u01B0\u1EE3c ngay!`;
  if (p.walk_min && p.walk_min <= 5) return `\u{1F6B6} Ch\u1EC9 ${p.walk_min} ph\xFAt \u0111i b\u1ED9 ra ga${st ? " " + st : ""} \u2014 \u0111i l\xE0m, \u0111i h\u1ECDc c\u1EF1c ti\u1EC7n!`;
  if (+p.size_m2 >= 30) return `\u{1F3E1} C\u0103n r\u1ED9ng ${p.size_m2}\u33A1${near} \u2014 \u1EDF tho\u1EA3i m\xE1i, h\u1EE3p \u1EDF 2 ng\u01B0\u1EDDi ho\u1EB7c gia \u0111\xECnh`;
  return `\u{1F3E0} C\u0103n m\u1EDBi c\u1EADp nh\u1EADt${near}, m\xECnh v\u1EEBa ki\u1EC3m tra c\xF2n tr\u1ED1ng \u2014 ai \u0111ang t\xECm nh\xE0 khu n\xE0y xem th\u1EED nh\xE9 \u{1F447}`;
}
var perksVi = (p) => [p.zero_initial && "0 \u5186 \u0111\u1EA7u v\xE0o: kh\xF4ng ti\u1EC1n c\u1ECDc, kh\xF4ng ti\u1EC1n l\u1EC5", p.furnished && "C\xF3 s\u1EB5n \u0111\u1ED3 n\u1ED9i th\u1EA5t, \u0111i\u1EC7n m\xE1y", p.foreigner_ok && "Nh\u1EADn ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i", p.pet_ok && "Nu\xF4i th\xFA c\u01B0ng \u0111\u01B0\u1EE3c"].filter(Boolean);
function suitsVi(p) {
  const big = +p.size_m2 >= 30 || /^[2-9]|LDK/.test(p.layout || "");
  const who = p.kind === "buy" ? "ng\u01B0\u1EDDi mu\u1ED1n mua nh\xE0 \u1EDF l\xE2u d\xE0i t\u1EA1i Nh\u1EADt" : big ? "c\u1EB7p \u0111\xF4i, 2 ng\u01B0\u1EDDi ho\u1EB7c gia \u0111\xECnh nh\u1ECF" : p.furnished ? "ng\u01B0\u1EDDi m\u1EDBi sang Nh\u1EADt, th\u1EF1c t\u1EADp sinh, k\u1EF9 s\u01B0, du h\u1ECDc sinh" : "ng\u01B0\u1EDDi \u1EDF 1 m\xECnh: du h\u1ECDc sinh, k\u1EF9 s\u01B0, ng\u01B0\u1EDDi \u0111i l\xE0m";
  return who + (p.foreigner_ok ? " \u2014 ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i thu\xEA \u0111\u01B0\u1EE3c" : "");
}
var yenEn = (n) => `\xA5${Math.round(+n || 0).toLocaleString("en-US")}`;
var yenJa = (n) => `${Math.round(+n || 0).toLocaleString("ja-JP")}\u5186`;
var manJa = (n) => `\u7D04${(Math.round((+n || 0) / 1e3) / 10).toLocaleString("ja-JP")}\u4E07\u5186`;
var stEnOf = (p) => (stationVi(p) || "").split(" (")[0];
var stEnFull = (p) => {
  const s = stationVi(p) || "";
  return /\(/.test(s) ? s.replace(/^(\S.*?) \((.+)\)$/, "$1 Station ($2)") : s ? s + " Station" : "";
};
function contentEn(p, type, clientName) {
  const ic = initialCost(p), buy = p.kind === "buy", st = stEnOf(p);
  const feeSum = (+p.kanri || 0) + (+p.monthly_extra || 0);
  const price = buy ? `Price ${yenEn(p.price)}` : `Rent ${yenEn(p.rent)}${feeSum ? ` + ${yenEn(feeSum)} fee` : ""} / month`;
  const perks = [p.zero_initial && "No deposit, no key money", p.furnished && "Fully furnished (bed, fridge, washing machine)", p.foreigner_ok && "Foreigners welcome", p.pet_ok && "Pets negotiable"].filter(Boolean);
  const confirmed = `Information confirmed on ${(/* @__PURE__ */ new Date(String(p.confirmed_at || today()).slice(0, 10) + "T00:00:00")).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}. The room may already be taken, message me to check.`;
  if (type === "zalo") {
    return [
      `Hi ${clientName === "b\u1EA1n" ? "there" : clientName}, here is ${p.layout ? "a " + p.layout : "an apartment"}${st ? ` near ${stEnFull(p)}` : ""}.`,
      `- ${price}`,
      !buy ? `- Move-in cost: about ${yenEn(ic.total)}` : "",
      ...perks.slice(0, 3).map((f) => "- " + f),
      "Would you like to see it? I can book a viewing for you."
    ].filter(Boolean).join("\n");
  }
  const hook = buy ? `\u{1F3E1} Home for sale${st ? " near " + st : ""} \xB7 ${yenEn(p.price)}. I can explain mortgages for foreigners in English.` : p.zero_initial && p.furnished ? `\u{1F525} No deposit, no key money, fully furnished${st ? " near " + st : ""}. Move in with just your suitcase!` : p.zero_initial ? `\u{1F525} Zero deposit & key money${st ? " near " + st : ""}: a much lighter move-in cost!` : p.furnished ? `\u{1F9F3} Furnished apartment${st ? " near " + st : ""}: bed, fridge and washing machine included. Perfect if you just arrived in Japan!` : p.walk_min && p.walk_min <= 5 ? `\u{1F6B6} Only ${p.walk_min} min walk to ${st ? st + " Station" : "the station"}!` : `\u{1F3E0} Just confirmed available${st ? " near " + st : ""}. Have a look if you're searching in this area \u{1F447}`;
  return [
    hook,
    "",
    `\u{1F3E0} ${[p.layout, p.size_m2 && p.size_m2 + " m\xB2", p.floor].filter(Boolean).join(" \xB7 ")}${p.built_year ? ` \xB7 built ${p.built_year}` : ""}`,
    p.station ? `\u{1F689} ${stEnFull(p)}${p.walk_min ? ` \xB7 ${p.walk_min} min walk` : ""}` : false,
    areaOf(p) ? `\u{1F4CD} ${areaOf(p)}` : false,
    `\u{1F4B4} ${price}`,
    !buy ? `\u{1F4B0} Move-in cost only about ${yenEn(ic.total)}${p.zero_initial ? " (no deposit, no key money)" : ""}` : false,
    "",
    ...perks.map((f) => "\u2705 " + f),
    "",
    "\u{1F91D} I help you in English, Vietnamese and Japanese from start to finish: viewing, contract, screening (\u5BE9\u67FB) and key handover.",
    "",
    "\u{1F4E9} Message me directly:",
    `\u{1F4AC} Messenger: ${AGENT.messenger}`,
    `\u{1F310} More homes: ${WEB}/en/`,
    MORE_EN,
    "",
    "#JapanHomeSupport #JapanApartment #RentInJapan #ForeignerFriendly #LivingInJapan" + (/[A-Za-z]/.test(st) ? ` #${st.replace(/[^A-Za-z0-9]/g, "")}` : ""),
    "\u2014",
    (SHOW_LEGAL ? LEGAL + "\n" : "") + confirmed
  ].filter((l) => l !== false).join("\n").replace(/\n{3,}/g, "\n\n");
}
function contentJaPost(p, type, clientName) {
  const ic = initialCost(p), buy = p.kind === "buy";
  const eki = p.station ? `${String(p.station).replace(/駅$/, "")}\u99C5${p.walk_min ? ` \u5F92\u6B69${p.walk_min}\u5206` : ""}` : "";
  const feeSum = (+p.kanri || 0) + (+p.monthly_extra || 0);
  const price = buy ? `\u4FA1\u683C ${yenJa(p.price)}` : `\u8CC3\u6599 ${yenJa(p.rent)}${feeSum ? ` \uFF0B \u7BA1\u7406\u8CBB\u7B49 ${yenJa(feeSum)}` : ""}`;
  const perks = [p.zero_initial && "\u6577\u91D1\u30FB\u793C\u91D1 0\u5186", p.furnished && "\u5BB6\u5177\u5BB6\u96FB\u4ED8\u304D\uFF08\u30D9\u30C3\u30C9\u30FB\u51B7\u8535\u5EAB\u30FB\u6D17\u6FEF\u6A5F\uFF09", p.foreigner_ok && "\u5916\u56FD\u7C4D\u306E\u65B9 \u76F8\u8AC7\u53EF", p.pet_ok && "\u30DA\u30C3\u30C8\u76F8\u8AC7\u53EF"].filter(Boolean);
  const confirmed = `\u60C5\u5831\u78BA\u8A8D\u65E5\uFF1A${String(p.confirmed_at || today()).slice(0, 10).replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1\u5E74$2\u6708$3\u65E5")}\u3002\u6210\u7D04\u6E08\u307F\u306E\u5834\u5408\u3082\u3054\u3056\u3044\u307E\u3059\u306E\u3067\u3001\u304A\u6C17\u8EFD\u306B\u304A\u554F\u3044\u5408\u308F\u305B\u304F\u3060\u3055\u3044\u3002`;
  if (type === "zalo") {
    return [
      `${clientName === "b\u1EA1n" ? "" : clientName + "\u69D8\n"}${eki || p.title}\u306E${p.layout || "\u304A\u90E8\u5C4B"}\u3092\u3054\u7D39\u4ECB\u3057\u307E\u3059\u3002`,
      `\u30FB${price}`,
      !buy ? `\u30FB\u521D\u671F\u8CBB\u7528 ${manJa(ic.total)}` : "",
      ...perks.slice(0, 3).map((f) => "\u30FB" + f),
      "\u3054\u5185\u898B\u3092\u3054\u5E0C\u671B\u3067\u3057\u305F\u3089\u3001\u65E5\u7A0B\u3092\u8ABF\u6574\u3044\u305F\u3057\u307E\u3059\u3002"
    ].filter(Boolean).join("\n");
  }
  const hook = buy ? `\u{1F3E1} \u58F2\u8CB7\u7269\u4EF6${eki ? "\uFF5C" + eki : ""}\uFF5C\u5916\u56FD\u7C4D\u306E\u65B9\u306E\u4F4F\u5B85\u30ED\u30FC\u30F3\u3082\u3054\u76F8\u8AC7\u304F\u3060\u3055\u3044` : p.zero_initial && p.furnished ? `\u{1F525} \u6577\u91D1\u30FB\u793C\u91D10\u5186\uFF0B\u5BB6\u5177\u5BB6\u96FB\u4ED8\u304D${eki ? "\uFF5C" + eki : ""}\uFF5C\u30B9\u30FC\u30C4\u30B1\u30FC\u30B91\u3064\u3067\u5165\u5C45\u3067\u304D\u307E\u3059` : p.zero_initial ? `\u{1F525} \u6577\u91D1\u30FB\u793C\u91D10\u5186${eki ? "\uFF5C" + eki : ""}\uFF5C\u521D\u671F\u8CBB\u7528\u3092\u6291\u3048\u305F\u3044\u65B9\u306B` : p.furnished ? `\u{1F9F3} \u5BB6\u5177\u5BB6\u96FB\u4ED8\u304D${eki ? "\uFF5C" + eki : ""}\uFF5C\u6765\u65E5\u76F4\u5F8C\u306E\u65B9\u3082\u3059\u3050\u4F4F\u3081\u307E\u3059` : `\u{1F3E0} \u7A7A\u5BA4\u78BA\u8A8D\u6E08\u307F${eki ? "\uFF5C" + eki : ""}\uFF5C\u3053\u306E\u30A8\u30EA\u30A2\u3067\u304A\u90E8\u5C4B\u63A2\u3057\u4E2D\u306E\u65B9\u306F\u305C\u3072`;
  return [
    hook,
    "",
    `\u{1F3E0} ${[p.layout, p.size_m2 && p.size_m2 + "\u33A1", p.floor].filter(Boolean).join("\u30FB")}${p.built_year ? `\u30FB${p.built_year}\u5E74\u7BC9` : ""}`,
    eki ? `\u{1F689} ${eki}` : false,
    areaOf(p) ? `\u{1F4CD} ${areaOf(p)}` : false,
    `\u{1F4B4} ${price}${buy ? "" : "\uFF0F\u6708"}`,
    !buy ? `\u{1F4B0} \u521D\u671F\u8CBB\u7528 ${manJa(ic.total)}${p.zero_initial ? "\uFF08\u6577\u91D1\u30FB\u793C\u91D1\u306A\u3057\uFF09" : ""}` : false,
    "",
    ...perks.map((f) => "\u2705 " + f),
    "",
    "\u{1F91D} \u65E5\u672C\u8A9E\u30FB\u30D9\u30C8\u30CA\u30E0\u8A9E\u30FB\u82F1\u8A9E\u3067\u3001\u5185\u898B\u304B\u3089\u5951\u7D04\u30FB\u5165\u5C45\u5BE9\u67FB\u30FB\u9375\u306E\u53D7\u3051\u6E21\u3057\u307E\u3067\u30B5\u30DD\u30FC\u30C8\u3057\u307E\u3059\u3002",
    "",
    "\u{1F4E9} \u304A\u554F\u3044\u5408\u308F\u305B\u306F\u30E1\u30C3\u30BB\u30FC\u30B8\u3067\uFF1A",
    `\u{1F4AC} Messenger: ${AGENT.messenger}`,
    `\u{1F310} \u307B\u304B\u306E\u7269\u4EF6\uFF1A${WEB}/ja/`,
    "\u{1F449} \u307B\u304B\u306B\u3082\u591A\u6570\u3054\u3056\u3044\u307E\u3059\u3002\u95A2\u6771\u30A8\u30EA\u30A2\uFF08\u6771\u4EAC\u30FB\u57FC\u7389\u30FB\u5343\u8449\u30FB\u795E\u5948\u5DDD\uFF09\u5BFE\u5FDC\u3067\u3059 \u{1F3E0}",
    "",
    "#JapanHomeSupport #\u8CC3\u8CB8 #\u304A\u90E8\u5C4B\u63A2\u3057 #\u5916\u56FD\u4EBA\u53EF" + (p.furnished ? " #\u5BB6\u5177\u5BB6\u96FB\u4ED8\u304D" : "") + (p.zero_initial ? " #\u521D\u671F\u8CBB\u75280\u5186" : "") + (p.station ? ` #${String(p.station).replace(/駅$/, "")}` : ""),
    "\u2014",
    (SHOW_LEGAL ? LEGAL + "\n" : "") + confirmed
  ].filter((l) => l !== false).join("\n").replace(/\n{3,}/g, "\n\n");
}
function contentFor(p, type, clientName = "b\u1EA1n", lang = "vi") {
  if (type !== "ja" && lang === "en") return contentEn(p, type, clientName);
  if (type !== "ja" && lang === "ja") return contentJaPost(p, type, clientName);
  const ic = initialCost(p);
  const feeSum = (+p.kanri || 0) + (+p.monthly_extra || 0);
  const rent = p.kind === "buy" ? `Gi\xE1 ${man(p.price || 0)}` : `Ti\u1EC1n nh\xE0 ${man(+p.rent || 0)}${feeSum ? ` + ph\xED QL/kh\xE1c ${feeSum.toLocaleString("ja-JP")}\u5186` : ""}/th\xE1ng`;
  const where = p.station ? `g\u1EA7n ga ${stationVi(p)}${p.walk_min ? ` (${p.walk_min} ph\xFAt \u0111i b\u1ED9)` : ""}` : p.address || "";
  const feats = [p.furnished && "C\xF3 s\u1EB5n \u0111\u1ED3 n\u1ED9i th\u1EA5t, x\xE1ch vali v\xE0o \u1EDF", p.zero_initial && "C\u0103n 0 \u5186 chi ph\xED \u0111\u1EA7u v\xE0o (kh\xF4ng c\u1ECDc, kh\xF4ng l\u1EC5)", p.foreigner_ok && "Nh\u1EADn ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i", p.pet_ok && "Nu\xF4i th\xFA c\u01B0ng \u0111\u01B0\u1EE3c", p.built_year && `X\xE2y n\u0103m ${p.built_year}`].filter(Boolean);
  const hl = highlights(p);
  const legal = `${SHOW_LEGAL ? LEGAL + "\n" : ""}Th\xF4ng tin x\xE1c nh\u1EADn ng\xE0y ${fmtDate(p.confirmed_at || today())}. C\u0103n c\xF3 th\u1EC3 \u0111\xE3 c\xF3 ng\u01B0\u1EDDi \u0111\u1EB7t, nh\u1EAFn \u0111\u1EC3 ki\u1EC3m tra.`;
  if (type === "fb") {
    const stName = stationVi(p) ? stationVi(p).split(" (")[0] : "";
    const tag = stName ? ` #${stName}` : "";
    const area = areaOf(p);
    const buy = p.kind === "buy";
    return [
      hookVi(p),
      "",
      `\u{1F3E0} ${[p.layout, p.size_m2 && p.size_m2 + "\u33A1", p.floor].filter(Boolean).join(" \xB7 ")}${p.built_year ? ` \xB7 x\xE2y n\u0103m ${p.built_year}` : ""}`,
      p.station ? `\u{1F689} Ga ${stationVi(p)}${p.walk_min ? ` \xB7 ${p.walk_min} ph\xFAt \u0111i b\u1ED9` : ""}` : false,
      area ? `\u{1F4CD} ${area}` : false,
      `\u{1F4B4} ${rent}`,
      !buy ? `\u{1F4B0} Chi ph\xED v\xE0o nh\xE0 ch\u1EC9 kho\u1EA3ng ${man(ic.total)}${p.zero_initial ? " (kh\xF4ng c\u1ECDc, kh\xF4ng l\u1EC5)" : ""}` : false,
      "",
      ...perksVi(p).map((f) => "\u2705 " + f),
      ...hl.map((f) => "\u2728 " + f),
      "",
      `\u{1F3AF} H\u1EE3p v\u1EDBi: ${suitsVi(p)}`,
      `\u{1F91D} M\xECnh h\u1ED7 tr\u1EE3 ti\u1EBFng Vi\u1EC7t t\u1EEB A\u2013Z: \u0111i xem nh\xE0, \u0111\u1ECDc h\u1EE3p \u0111\u1ED3ng, chu\u1EA9n b\u1ECB h\u1ED3 s\u01A1 \u5BE9\u67FB, \u0111\u1EBFn ng\xE0y nh\u1EADn ch\xECa kho\xE1.`,
      "",
      "\u{1F4E9} Inbox tr\u1EF1c ti\u1EBFp cho m\xECnh \u0111\u1EC3 \u0111\u01B0\u1EE3c t\u01B0 v\u1EA5n:",
      `\u{1F4AC} Messenger: ${AGENT.messenger} \xB7 Zalo: ${AGENT.zalo}`,
      `\u{1F310} Xem th\xEAm c\u0103n: ${AGENT.web}`,
      MORE_VI,
      "",
      `#JapanHomeSupport #thuenhanhatban #thuenhanhat #nhaonhat #nguoivietonhat${tag}`,
      "\u2014",
      legal
    ].filter((l) => l !== null && l !== void 0 && l !== false).join("\n").replace(/\n{3,}/g, "\n\n");
  }
  if (type === "zalo") {
    return `Ch\xE0o ${clientName}, m\xECnh g\u1EEDi b\u1EA1n c\u0103n ${p.title}${where ? " " + where : ""}.
- ${rent}
${p.kind !== "buy" ? `- Chi ph\xED v\xE0o nh\xE0 kho\u1EA3ng ${man(ic.total)}
` : ""}${[...feats, ...hl].slice(0, 4).map((f) => "- " + f).join("\n")}
B\u1EA1n mu\u1ED1n \u0111i xem kh\xF4ng? M\xECnh h\u1EB9n l\u1ECBch gi\xFAp b\u1EA1n nh\xE9.`;
  }
  if (type === "ja") {
    return `\u304A\u4E16\u8A71\u306B\u306A\u3063\u3066\u304A\u308A\u307E\u3059\u3002Japan Home Support\u306E\u30B0\u30A8\u30F3\u3068\u7533\u3057\u307E\u3059\u3002
${p.address || p.title}\uFF08${[p.layout, p.rent && "\u8CC3\u6599" + (+p.rent).toLocaleString("ja-JP") + "\u5186"].filter(Boolean).join("\u30FB")}\uFF09\u306B\u3064\u304D\u307E\u3057\u3066\u3001\u73FE\u5728\u306E\u7A7A\u5BA4\u72B6\u6CC1\u3068\u3001\u5916\u56FD\u7C4D\u306E\u65B9\uFF08\u5728\u7559\u8CC7\u683C\uFF1A\uFF3F\uFF3F\uFF3F\uFF09\u306E\u304A\u7533\u8FBC\u307F\u53EF\u5426\u3092\u3054\u78BA\u8A8D\u3044\u305F\u3060\u3051\u307E\u3059\u3067\u3057\u3087\u3046\u304B\u3002
\u3088\u308D\u3057\u304F\u304A\u9858\u3044\u3044\u305F\u3057\u307E\u3059\u3002`;
  }
  return "";
}
var highlights = (p) => String(p.highlights || "").split(/\n+/).map((s) => s.replace(/^[-•・*\s]+/, "").trim()).filter(Boolean).slice(0, 6);
var HL_EN = {
  "Toilet v\xE0 ph\xF2ng t\u1EAFm ri\xEAng": "Separate bath and toilet",
  "B\u1ED3n r\u1EEDa m\u1EB7t ri\xEAng": "Separate washbasin",
  "C\u1ED5ng kho\xE1 t\u1EF1 \u0111\u1ED9ng": "Auto-lock entrance",
  "C\xF3 h\u1ED9p nh\u1EADn h\xE0ng": "Parcel delivery box",
  "C\u0103n g\xF3c, tho\xE1ng": "Corner unit, bright and airy",
  "Internet mi\u1EC5n ph\xED": "Free internet",
  "Ch\u1ED7 m\xE1y gi\u1EB7t trong nh\xE0": "Indoor washer space",
  "M\xE1y s\u1EA5y ph\xF2ng t\u1EAFm": "Bathroom dryer",
  "Kh\xF4ng c\u1EA7n ng\u01B0\u1EDDi b\u1EA3o l\xE3nh": "No personal guarantor needed",
  "C\xF3 thang m\xE1y": "Elevator",
  "H\u01B0\u1EDBng Nam, nhi\u1EC1u n\u1EAFng": "South-facing, lots of sunlight",
  "G\u1EA7n ga": "Close to the station"
};
var highlightsEn = (p) => highlights(p).map((h) => HL_EN[h] || (/^[\x20-\x7E]+$/.test(h) ? h : "")).filter(Boolean);
var feeOf = (p) => (+p.kanri || 0) + (+p.monthly_extra || 0);
var stTag = (st) => /^[A-Za-z][A-Za-z\s\-]*$/.test(st) ? "#" + st.replace(/[^A-Za-z0-9]/g, "") : "";
function hookEn(p) {
  const st = stEnOf(p), near = st ? ` near ${st} Station` : prefEn(p) ? ` in ${prefEn(p)}` : "";
  if (p.kind === "buy") return `\u{1F3E1} Home for sale${near} \xB7 ${yenEn(p.price)}. Buying as a foreigner? I'll walk you through it in English.`;
  if (p.zero_initial && p.furnished) return `\u{1F525} No deposit, no key money AND fully furnished${near}. Just bring your suitcase!`;
  if (p.zero_initial) return `\u{1F525} No deposit, no key money${near}. Move in for far less upfront.`;
  if (p.furnished) return `\u{1F9F3} Fully furnished${near}: bed, fridge and washer ready from day one. Ideal if you've just arrived in Japan.`;
  if (p.walk_min && p.walk_min <= 5) return `\u{1F6B6} Only ${p.walk_min} min walk to ${st ? st + " Station" : "the station"}. An easy commute, every single day.`;
  if (+p.size_m2 >= 30) return `\u{1F3E1} ${p.size_m2} m\xB2 of space${near}. Plenty of room for two or a small family.`;
  return `\u{1F3E0} Just confirmed available${near}. House-hunting in this area? Take a look \u{1F447}`;
}
var perksEn = (p) => [p.zero_initial && "No deposit & no key money", p.furnished && "Fully furnished (bed, fridge, washer)", p.foreigner_ok && "Foreigners welcome", p.pet_ok && "Pets negotiable"].filter(Boolean);
function suitsEn(p) {
  const big = +p.size_m2 >= 30 || /^[2-9]|LDK/.test(p.layout || "");
  return p.kind === "buy" ? "anyone planning to settle in Japan long-term" : big ? "couples or small families" : p.furnished ? "newcomers to Japan, interns, engineers and students" : "singles (students, engineers, working professionals)";
}
function tagsEn(p) {
  const st = p ? stEnOf(p) : "", pref = p ? prefEn(p) : "", addr = p ? String(p.address || "") : "";
  return [
    "#TokyoApartment",
    "#RentInJapan",
    "#ForeignerFriendly",
    "#MovingToJapan",
    "#JapanLife",
    "#LivingInJapan",
    "#ApartmentHunting",
    "#JapanHomeSupport",
    pref && pref !== "Tokyo" && `#${pref}`,
    /横浜市/.test(addr) && "#Yokohama",
    /川崎市/.test(addr) && "#Kawasaki",
    stTag(st),
    p?.furnished && "#FurnishedApartment",
    p?.zero_initial && "#NoKeyMoney"
  ].filter(Boolean).filter((t, i, a) => a.indexOf(t) === i);
}
var confirmedEn = (p) => `Info checked ${(/* @__PURE__ */ new Date(String(p.confirmed_at || today()).slice(0, 10) + "T00:00:00")).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}. Homes go fast, so message to confirm it's still available.`;
var SUPPORT_EN = "\u{1F91D} English support from viewing to key handover: application, screening (\u5BE9\u67FB), guarantor company and contract. (Ti\u1EBFng Vi\u1EC7t \xB7 \u65E5\u672C\u8A9E too.)";
var PLATFORMS = [
  { key: "fb_page", name: "Facebook Page", limit: 5e3, open: () => "https://business.facebook.com/latest/composer", hint: "M\u1EDF Meta Business Suite \u2192 d\xE1n n\u1ED9i dung + \u1EA3nh th\u1EBB \u2192 c\xF3 th\u1EC3 \u0111\u0103ng c\xF9ng l\xFAc l\xEAn Instagram." },
  { key: "own_group", name: "Nh\xF3m Thu\xEA Nh\xE0 Nh\u1EADt B\u1EA3n (c\u1EE7a m\xECnh)", limit: 5e3, open: () => GROUP_URL, hint: "\u0110\u0103ng b\u1EB1ng Page Japan Home Support v\xE0o nh\xF3m c\u1EE7a m\xECnh, c\xF9ng l\xFAc v\u1EDBi b\xE0i tr\xEAn Page. D\xF9ng chung \u1EA3nh th\u1EBB." },
  { key: "instagram", name: "Instagram", limit: 2200, open: () => "https://www.instagram.com/", hint: "C\u1EA7n \u1EA3nh: d\xF9ng \u1EA3nh th\u1EBB 1080\xD71350. Link kh\xF4ng b\u1EA5m \u0111\u01B0\u1EE3c trong caption \u2192 ghi 'link \u1EDF bio'." },
  { key: "threads", name: "Threads", limit: 500, open: (t) => `https://www.threads.net/intent/post?text=${encodeURIComponent(t)}` },
  { key: "x", name: "X (Twitter)", limit: 280, open: (t) => `https://x.com/intent/post?text=${encodeURIComponent(t)}` },
  { key: "tiktok", name: "TikTok", limit: 2200, open: () => "https://www.tiktok.com/tiktokstudio/upload", hint: "TikTok c\u1EA7n video ho\u1EB7c \u1EA3nh (ch\u1EBF \u0111\u1ED9 \u1EA3nh). Quay 15\u201330 gi\xE2y \u0111i m\u1ED9t v\xF2ng c\u0103n nh\xE0 l\xE0 t\u1ED1t nh\u1EA5t." },
  { key: "reddit", name: "Reddit (English)", limit: 4e4, open: (t, x) => `https://www.reddit.com/submit?type=TEXT&title=${encodeURIComponent(x.title || "")}&text=${encodeURIComponent(t)}`, hint: "\u26A0 H\u1EA7u h\u1EBFt subreddit (r/japanlife, r/movingtojapan) C\u1EA4M qu\u1EA3ng c\xE1o. Ch\u1EC9 \u0111\u0103ng \u1EDF n\u01A1i cho ph\xE9p, ho\u1EB7c d\xF9ng \u0111\u1EC3 tr\u1EA3 l\u1EDDi c\xE2u h\u1ECFi." }
];
var truncate = (s, n) => s.length <= n ? s : s.slice(0, n - 1).trimEnd() + "\u2026";
var hashtag = (s) => "#" + String(s || "").replace(/[\s・·\-()（）駅]/g, "");
function propText(p, key, variant = 0, lang = "en") {
  if (lang !== "vi") return propTextEn(p, key, variant);
  const st = stationVi(p), ic = initialCost(p);
  const price = p.kind === "buy" ? man(p.price || 0) : `${man(+p.rent || 0)}/th\xE1ng`;
  const shortWhere = st ? `g\u1EA7n ga ${st}${p.walk_min ? ` (${p.walk_min}\u2032)` : ""}` : p.address || "";
  const perks = [p.zero_initial && "0\u5186 \u0111\u1EA7u v\xE0o", p.furnished && "c\xF3 s\u1EB5n \u0111\u1ED3", p.foreigner_ok && "nh\u1EADn ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i", p.pet_ok && "nu\xF4i th\xFA c\u01B0ng \u0111\u01B0\u1EE3c"].filter(Boolean);
  const tags = [
    "#JapanHomeSupport",
    "#thuenhanhatban",
    "#thuenhanhat",
    "#nhaonhat",
    "#nguoivietonhat",
    "#duhocsinhnhat",
    "#kysunhat",
    "#tokyo",
    "#japanlife",
    "#\u6771\u4EAC\u8CC3\u8CB8",
    "#\u5916\u56FD\u4EBA\u53EF",
    p.furnished && "#\u5BB6\u5177\u5BB6\u96FB\u4ED8\u304D",
    p.zero_initial && "#\u521D\u671F\u8CBB\u75280\u5186",
    st && hashtag(st.split(" (")[0]),
    st && hashtag(p.station),
    p.layout && hashtag(p.layout)
  ].filter(Boolean).filter((t, i, a) => a.indexOf(t) === i);
  switch (key) {
    case "fb_page":
    case "own_group":
      return contentFor(p, "fb");
    case "instagram":
      return [
        `\u{1F3E0} ${p.layout || ""} ${shortWhere}`.trim(),
        `\u{1F4B4} ${price}${p.kind !== "buy" ? ` \xB7 v\xE0o nh\xE0 kho\u1EA3ng ${man(ic.total)}` : ""}`,
        perks.length ? "\u2705 " + perks.join(" \xB7 ") : "",
        "",
        `\u{1F4E9} Nh\u1EAFn tin tr\u1EF1c ti\u1EBFp ho\u1EB7c xem link \u1EDF bio (${AGENT.web}). T\u01B0 v\u1EA5n ti\u1EBFng Vi\u1EC7t \xB7 \u65E5\u672C\u8A9E \xB7 English.`,
        "",
        MORE_VI,
        SHOW_LEGAL ? LEGAL : "",
        "",
        tags.slice(0, 20).join(" ")
      ].filter((l) => l !== "").join("\n").replace(/\n\n\n+/g, "\n\n");
    case "threads":
      return truncate([
        `\u{1F3E0} ${p.layout || ""} ${shortWhere} \xB7 ${price}`,
        perks.length ? perks.join(" \xB7 ") : "",
        p.kind !== "buy" ? `Ph\xED v\xE0o nh\xE0 (tr\u1EA3 1 l\u1EA7n) kho\u1EA3ng ${man(ic.total)}.` : "",
        `Inbox tr\u1EF1c ti\u1EBFp m\xECnh: ${WEB}`,
        legalShort()
      ].filter(Boolean).join("\n"), 500);
    case "x": {
      const tail = `
${WEB}${legalShort() ? "\n" + legalShort() : ""}`;
      const head = `\u{1F3E0} ${p.layout || ""} ${shortWhere} \xB7 ${price}${perks.length ? " \xB7 " + perks.slice(0, 2).join(", ") : ""} #thuenhanhat #tokyo`;
      return truncate(head, 280 - 23 - legalShort().length - 3) + tail;
    }
    case "tiktok":
      return [
        `\u1EDE ${st ? "g\u1EA7n ga " + st : "Tokyo"} ${price} th\xEC \u0111\u01B0\u1EE3c nh\xE0 th\u1EBF n\xE0o? \u{1F440}`,
        `${p.layout || ""}${p.size_m2 ? " \xB7 " + p.size_m2 + "\u33A1" : ""}${perks.length ? " \xB7 " + perks.join(" \xB7 ") : ""}`,
        "Inbox tr\u1EF1c ti\u1EBFp m\xECnh \u0111\u1EC3 \u0111i xem, link \u1EDF bio \u{1F446} Khu v\u1EF1c Kanto (Tokyo \xB7 Saitama \xB7 Chiba \xB7 Kanagawa).",
        tags.slice(0, 8).join(" "),
        legalShort()
      ].filter(Boolean).join("\n");
    case "zalo":
    case "line":
    case "group": {
      const opens = [
        `M\xECnh c\xF3 c\u0103n ${p.layout || ""} ${shortWhere} \u0111ang tr\u1ED1ng, ai \u0111ang t\xECm nh\xE0 khu n\xE0y tham kh\u1EA3o nh\xE9 \u{1F447}`,
        `G\u1EEDi c\xE1c b\u1EA1n \u0111ang t\xECm nh\xE0 quanh ${st || "Tokyo"}: c\u0103n ${p.layout || ""} ${price}, m\xECnh v\u1EEBa ki\u1EC3m tra c\xF2n tr\u1ED1ng \u{1F3E0}`,
        `C\u0103n m\u1EDBi c\u1EADp nh\u1EADt h\xF4m nay \u{1F3E0} ${p.layout || ""} \xB7 ${shortWhere}`
      ];
      const feeSum = (+p.kanri || 0) + (+p.monthly_extra || 0);
      return [
        opens[variant % opens.length],
        `- ${p.kind === "buy" ? "Gi\xE1" : "Ti\u1EC1n nh\xE0"}: ${price}${feeSum ? ` + ph\xED QL ${feeSum.toLocaleString("ja-JP")}\u5186` : ""}`,
        p.kind !== "buy" ? `- Chi ph\xED v\xE0o nh\xE0 kho\u1EA3ng ${man(ic.total)}` : "",
        perks.length ? `- ${perks.join(", ")}` : "",
        ...highlights(p).slice(0, 3).map((h) => "- " + h),
        `\u{1F4E9} Inbox tr\u1EF1c ti\u1EBFp cho m\xECnh: ${AGENT.messenger} \xB7 Zalo ${AGENT.zalo}`,
        `\u{1F310} ${WEB}`,
        MORE_VI,
        legalShort()
      ].filter(Boolean).join("\n");
    }
    case "group_en":
    case "reddit":
      return propTextEn(p, key, variant);
  }
  return "";
}
var propTitle = (p) => `[${prefEn(p) || "Tokyo"}] ${p.layout || "Apartment"}${p.station ? ` near ${stEnFull(p)}` : ""}${p.rent ? ` \u2013 \xA5${(+p.rent).toLocaleString("en-US")}/mo` : ""}${p.foreigner_ok ? ", foreigners OK" : ""}`;
function propTextEn(p, key, variant = 0) {
  const ic = initialCost(p), buy = p.kind === "buy", st = stEnOf(p), fee = feeOf(p);
  const lay = p.layout || (buy ? "Home" : "Apartment");
  const where = st ? `near ${st} Station` : prefEn(p) ? `in ${prefEn(p)}` : "in Tokyo";
  const price = buy ? yenEn(p.price) : `${yenEn(p.rent)}/month`;
  const priceFull = buy ? `Price ${yenEn(p.price)}` : `Rent ${yenEn(p.rent)}${fee ? ` + ${yenEn(fee)} fees` : ""} / month`;
  const moveIn = buy ? "" : `Move-in cost: approx. ${yenEn(ic.total)} (one-time, estimate)`;
  const perks = perksEn(p), hl = highlightsEn(p), tags = tagsEn(p);
  const specs = [lay, p.size_m2 && `${p.size_m2} m\xB2`, p.floor].filter(Boolean).join(" \xB7 ") + (p.built_year ? ` \xB7 built ${p.built_year}` : "");
  switch (key) {
    case "fb_page":
    case "own_group": {
      const area = [prefEn(p), areaOf(p)].filter(Boolean).join(" \xB7 ");
      return [
        hookEn(p),
        "",
        `\u{1F3E0} ${specs}`,
        p.station ? `\u{1F689} ${stEnFull(p)}${p.walk_min ? ` \xB7 ${p.walk_min} min walk` : ""}` : "",
        area ? `\u{1F4CD} ${area}` : "",
        `\u{1F4B4} ${priceFull}`,
        moveIn ? `\u{1F4B0} ${moveIn}` : "",
        "",
        ...perks.map((f) => "\u2705 " + f),
        ...hl.map((f) => "\u2728 " + f),
        "",
        `\u{1F465} Great for: ${suitsEn(p)}`,
        SUPPORT_EN,
        "",
        key === "own_group" ? `\u{1F4AC} Comment "info" or message the page for more photos, the floor plan and viewing times.` : "\u{1F4E9} Message the page to check availability or book a viewing.",
        MORE_EN,
        "",
        tags.slice(0, 12).join(" "),
        "\u2014",
        (SHOW_LEGAL ? LEGAL + "\n" : "") + confirmedEn(p)
      ].join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "");
    }
    case "instagram":
      return [
        `${hookEn(p)}`,
        "",
        `\u{1F3E0} ${specs}`,
        p.station ? `\u{1F689} ${stEnFull(p)}${p.walk_min ? ` \xB7 ${p.walk_min} min walk` : ""}` : `\u{1F4CD} ${prefEn(p) || "Tokyo area"}`,
        `\u{1F4B4} ${priceFull}`,
        moveIn ? `\u{1F4B0} ${moveIn}` : "",
        perks.length ? "\u2705 " + perks.join(" \xB7 ") : "",
        "",
        "\u{1F4E9} DM us to check availability or book a viewing. English support from viewing to keys.",
        "",
        MORE_EN,
        SHOW_LEGAL ? LEGAL : "",
        "",
        [...tags, "#JapanRealEstate", "#ExpatLife", "#StudyInJapan", "#WorkInJapan"].slice(0, 20).join(" ")
      ].join("\n").replace(/\n{3,}/g, "\n\n");
    case "threads":
      return truncate([
        `\u{1F3E0} ${lay} ${where} \xB7 ${price}`,
        perks.length ? perks.join(" \xB7 ") : "",
        moveIn ? moveIn + "." : "",
        "DM me to check availability. English support from viewing to keys.",
        `${WEB}/en/`,
        legalShort()
      ].filter(Boolean).join("\n"), 500);
    case "x": {
      const tail = `
${WEB}/en/${legalShort() ? "\n" + legalShort() : ""}`;
      const head = `\u{1F3E0} ${lay} ${where} \xB7 ${price}${perks.length ? " \xB7 " + perks.slice(0, 2).join(" \xB7 ") : ""} #TokyoApartment #RentInJapan`;
      return truncate(head, 280 - 23 - legalShort().length - 3) + tail;
    }
    case "tiktok": {
      const hook = buy ? `Buying a home in Japan as a foreigner? \u{1F3E1} ${lay} ${where} \xB7 ${price}` : p.zero_initial ? `No deposit. No key money. ${lay} ${where} for ${price} \u{1F525}` : p.furnished ? `Fully furnished ${lay} ${where}: move in with just a suitcase \u{1F9F3}` : `POV: you found a ${lay} ${where} for ${price} \u{1F440}`;
      return [
        hook,
        [p.size_m2 && `${p.size_m2} m\xB2`, ...perks].filter(Boolean).join(" \xB7 "),
        moveIn ? moveIn + "." : "",
        "DM us to check availability \u{1F4E9} English support from viewing to keys.",
        tags.slice(0, 8).join(" "),
        legalShort()
      ].filter(Boolean).join("\n");
    }
    case "reddit": {
      return [
        `${lay}${p.size_m2 ? `, ${p.size_m2} m\xB2` : ""}${p.station ? `, ${p.walk_min || "?"} min walk from ${st} Station` : ""}${prefEn(p) ? `, ${prefEn(p)}` : ""}`,
        "",
        `- ${priceFull}`,
        moveIn ? `- Estimated ${moveIn.charAt(0).toLowerCase() + moveIn.slice(1)}` : "",
        ...perks.map((f) => "- " + f),
        ...hl.map((f) => "- " + f),
        "",
        `Disclosure: I'm a staff member at a licensed real estate brokerage in Tokyo${SHOW_LEGAL ? ` (${COMPANY.name_en}${COMPANY.license ? ", license " + COMPANY.license : ""})` : ""}. Happy to answer questions in English. More info: ${WEB}/en/`
      ].filter((l, i, a) => l !== "" || a[i - 1] !== "" && i > 0).join("\n");
    }
    default: {
      const opens = [
        hookEn(p),
        `Looking for a place around ${st || prefEn(p) || "Tokyo"}? ${lay} \xB7 ${price}, just confirmed available \u{1F3E0}`,
        `New listing today \u{1F3E0} ${lay} \xB7 ${where} \xB7 ${price}${p.foreigner_ok ? " \xB7 foreigners welcome" : ""}`
      ];
      return [
        opens[variant % opens.length],
        "",
        `\u{1F4B4} ${priceFull}`,
        moveIn ? `\u{1F4B0} ${moveIn}` : "",
        `\u{1F3E0} ${specs}`,
        perks.length ? `\u2705 ${perks.join(" \xB7 ")}` : "",
        ...hl.slice(0, 3).map((h) => "\u2728 " + h),
        "",
        SUPPORT_EN,
        "",
        `\u{1F4E9} Message me directly: ${AGENT.messenger} \xB7 ${WEB}/en/`,
        MORE_EN,
        legalShort()
      ].join("\n").replace(/\n{3,}/g, "\n\n").trim();
    }
  }
}
function freeText(base, key, link, variant = 0, lang = "en") {
  if (lang !== "vi" || key === "group_en") return freeTextEn(base, key, link, variant);
  const t = base.trim(), url = link || WEB;
  const cta = `\u{1F4E9} Inbox tr\u1EF1c ti\u1EBFp cho m\xECnh (ti\u1EBFng Vi\u1EC7t \xB7 \u65E5\u672C\u8A9E \xB7 English)
\u{1F4AC} Messenger: ${AGENT.messenger} \xB7 Zalo: ${AGENT.zalo}
\u{1F310} ${url}
${MORE_VI}`;
  const tags = "#thuenhanhat #nhaonhat #nguoivietonhat #duhocsinhnhat #kysunhat #tokyo #japanlife #\u6771\u4EAC\u8CC3\u8CB8 #\u5916\u56FD\u4EBA\u53EF";
  switch (key) {
    case "fb_page":
    case "own_group":
    case "zalo":
      return `${t}

${cta}`;
    case "instagram":
      return `${t}

\u{1F4E9} Nh\u1EAFn tin tr\u1EF1c ti\u1EBFp ho\u1EB7c xem link \u1EDF bio.

${tags}`;
    case "threads":
      return truncate(`${t}

${url}`, 500);
    case "x":
      return truncate(t, 280 - 24) + `
${url}`;
    case "tiktok":
      return truncate(t, 300) + `
Link \u1EDF bio \u{1F446}
#thuenhanhat #nhaonhat #tokyo #japanlife`;
    case "line":
    case "group":
      return `${["", "Chia s\u1EBB v\u1EDBi m\u1ECDi ng\u01B0\u1EDDi \u{1F447}\n", "Th\xF4ng tin h\u1EEFu \xEDch cho ai \u0111ang t\xECm nh\xE0 \u1EDF Nh\u1EADt \u{1F3E0}\n"][variant % 3]}${t}

C\u1EA7n h\u1ED7 tr\u1EE3 c\u1EE9 inbox tr\u1EF1c ti\u1EBFp m\xECnh: ${AGENT.messenger} \xB7 Zalo ${AGENT.zalo}. ${url}
Khu v\u1EF1c Kanto (Tokyo \xB7 Saitama \xB7 Chiba \xB7 Kanagawa) \u{1F3E0}`;
    case "reddit":
      return `${t}

(Disclosure: I work at a licensed real estate brokerage in Tokyo.)`;
  }
  return t;
}
function freeTextEn(base, key, link, variant = 0) {
  const t = String(base || "").trim(), url = link || `${WEB}/en/`;
  const tags = tagsEn(null).slice(0, 8).join(" ");
  switch (key) {
    case "fb_page":
    case "own_group":
      return `${t}

\u{1F4E9} Questions about renting in Japan? Message the page, we reply in English (Ti\u1EBFng Vi\u1EC7t \xB7 \u65E5\u672C\u8A9E too).
\u{1F449} Looking for a home in Tokyo, Saitama, Chiba or Kanagawa? Tell us your area, budget and move-in date.

${tags}`;
    case "instagram":
      return `${t}

\u{1F4E9} DM us for help finding a home in Tokyo, Saitama, Chiba or Kanagawa.

${tags} #ExpatLife #StudyInJapan #WorkInJapan`;
    case "threads":
      return truncate(`${t}

${url}`, 500);
    case "x":
      return truncate(t, 280 - 24) + `
${url}`;
    case "tiktok":
      return truncate(t, 300) + `
\u{1F4E9} DM us for help finding a home in Japan
#RentInJapan #TokyoApartment #MovingToJapan #JapanLife #ForeignerFriendly`;
    case "reddit":
      return `${t}

(Disclosure: I work at a licensed real estate brokerage in Tokyo.)`;
    case "zalo":
      return `${t}

\u{1F4E9} Message me: ${AGENT.messenger} \xB7 ${url}`;
    default:
      return `${["", "Sharing this for anyone house-hunting in Japan \u{1F447}\n", "Useful if you're looking for an apartment in Japan \u{1F3E0}\n"][variant % 3]}${t}

Need help finding a home? Message me (Long), English \xB7 Ti\u1EBFng Vi\u1EC7t \xB7 \u65E5\u672C\u8A9E: ${AGENT.messenger} \xB7 ${url}`;
  }
}
var groupKey = (c) => c.lang === "en" || c.category === "intl" ? "group_en" : "group";
var PL_SRC = { fb_page: "fb", own_group: "og", threads: "th", x: "x", zalo: "zl", line: "ln", reddit: "rd" };
var SRC_NAME = { fb: "Facebook Page", og: "Nh\xF3m c\u1EE7a m\xECnh", ig: "Instagram", tt: "TikTok", th: "Threads", x: "X", zl: "Zalo", ln: "LINE", rd: "Reddit", card: "QR \u1EA3nh th\u1EBB" };
var chSrc = (c) => "g" + String(c.id).replace(/-/g, "").slice(0, 8);
function withSrc(t, code) {
  if (!code) return t;
  return t.replace(/(?:https?:\/\/)?(?:www\.)?baryuu\.com(\/(?:en|ja)\/)?(?=$|[\s),.。])/gm, (_, p) => `https://baryuu.com${p || "/"}?src=${code}`);
}
var chCat = (c) => c.category === "community" ? "community" : c.category === "intl" ? "intl" : "rent";
var CAT_NAME = { rent: "Nh\xF3m nh\xE0", community: "C\u1ED9ng \u0111\u1ED3ng Vi\u1EC7t", intl: "Ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i" };
var perDay = (c) => c.posts_month ? c.posts_month / 30 : 0;
var isForeignCh = (c) => !!c.country && c.country !== "vn" || chCat(c) === "intl" || c.lang === "en";
function chScore(c) {
  if (!c.members && !c.posts_month) return isForeignCh(c) ? 20 : 0;
  const act = Math.min(perDay(c), 120) / 120;
  const size = c.members ? Math.max(0, Math.min(Math.log10(c.members) - 3, 2.7)) / 2.7 : 0;
  return Math.min(100, Math.round(100 * (0.5 * act + 0.5 * size) * { rent: 1, intl: 0.85, community: 0.75 }[chCat(c)] * (c.rules_limit_ads ? 0.6 : 1) * (isForeignCh(c) ? 1.25 : 1)));
}
var easyPost = (c) => chCat(c) === "rent" && perDay(c) >= 15 && !c.rules_limit_ads;
var rankChannels = (list) => list.slice().sort((a, b) => (b.pinned === true) - (a.pinned === true) || Math.min(100, chScore(b)) - Math.min(100, chScore(a)) || isForeignCh(b) - isForeignCh(a) || (a.sort || 0) - (b.sort || 0));
var DAILY_GROUP_LIMIT = 15;
var COUNTRIES = [
  ["vn", "Vi\u1EC7t Nam"],
  ["intl", "Qu\u1ED1c t\u1EBF (ti\u1EBFng Anh)"],
  ["np", "Nepal"],
  ["mm", "Myanmar"],
  ["ph", "Philippines"],
  ["id", "Indonesia"],
  ["lk", "Sri Lanka"],
  ["bd", "Bangladesh"],
  ["in", "\u1EA4n \u0110\u1ED9"],
  ["th", "Th\xE1i Lan"],
  ["cn", "Trung Qu\u1ED1c"],
  ["tw", "\u0110\xE0i Loan"],
  ["kr", "H\xE0n Qu\u1ED1c"],
  ["mn", "M\xF4ng C\u1ED5"],
  ["uz", "Uzbekistan"],
  ["pk", "Pakistan"],
  ["kh", "Campuchia"],
  ["br", "Brazil"]
];
var COUNTRY_NAME = Object.fromEntries(COUNTRIES);
var isJoined = (c) => !c.member_status || c.member_status === "joined";

// ../tools/templates-post.js
var LS = SHOW_LEGAL ? LEGAL_SHORT : "";
var cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
var tidy = (s) => s.replace(/\n{3,}/g, "\n\n").trim();
var GROUP_STYLES = [
  { id: "simple", name: "\u0110\u01A1n gi\u1EA3n (icon)", desc: "M\u1ED7i d\xF2ng 1 icon, ng\u1EAFn, d\u1EC5 \u0111\u1ECDc \xB7 cu\u1ED1i b\xE0i c\xF3 t\xEAn c\xF4ng ty (Long ch\u1ED1t 13/12)" },
  { id: "std", name: "Chu\u1EA9n", desc: "\u0110\u1EA7y \u0111\u1EE7 th\xF4ng tin, h\u1EE3p h\u1EA7u h\u1EBFt nh\xF3m nh\xE0" },
  { id: "short", name: "Ng\u1EAFn g\u1ECDn", desc: "4\u20135 d\xF2ng, h\u1EE3p nh\xF3m \u0111\xF4ng b\xE0i" },
  { id: "hook", name: "C\xE2u h\u1ECFi m\u1EDF \u0111\u1EA7u", desc: "M\u1EDF b\u1EB1ng c\xE2u h\u1ECFi, m\u1EDDi b\xECnh lu\u1EADn \u2192 t\u0103ng t\u01B0\u01A1ng t\xE1c" },
  { id: "cost", name: "Chi ph\xED t\u1EEBng kho\u1EA3n", desc: "Minh b\u1EA1ch chi ph\xED v\xE0o nh\xE0, t\u1EA1o tin t\u01B0\u1EDFng" },
  { id: "student", name: "Cho du h\u1ECDc sinh", desc: "Nh\u1EA5n gi\u1EA5y t\u1EDD, b\u1EA3o l\xE3nh cho du h\u1ECDc sinh" },
  { id: "family", name: "Cho gia \u0111\xECnh", desc: "Nh\u1EA5n di\u1EC7n t\xEDch, khu s\u1ED1ng, 2 ng\u01B0\u1EDDi tr\u1EDF l\xEAn" },
  { id: "moving", name: "S\u1EAFp chuy\u1EC3n nh\xE0", desc: "H\u1EE3p nh\xF3m cho t\u1EB7ng \u0111\u1ED3, baito, chuy\u1EC3n vi\u1EC7c" }
];
var yenEn2 = (n) => `\xA5${Math.round(+n || 0).toLocaleString("en-US")}`;
var yenJa2 = (n) => `${Math.round(+n || 0).toLocaleString("ja-JP")}\u5186`;
var COST_EN = ["Deposit (shikikin)", "Key money (reikin)", "Agency fee", "First month's rent", "Guarantor company (~50%)", "Insurance + lock change"];
function facts(p) {
  const st = stationVi(p), stShort = st ? st.split(" (")[0] : "";
  const buy = p.kind === "buy", ic = initialCost(p);
  return {
    st,
    stShort: stShort || areaOf(p).replace(/^(東京都|北海道|(?:大阪|京都)府|.{2,3}県)/, ""),
    buy,
    ic,
    lay: p.layout || (buy ? "Nh\xE0" : "C\u0103n"),
    where: st ? `g\u1EA7n ga ${st}${p.walk_min ? ` (${p.walk_min} ph\xFAt \u0111i b\u1ED9)` : ""}` : areaOf(p) || "Tokyo",
    whereEn: stShort ? `near ${stShort} Station${p.walk_min ? ` (${p.walk_min} min walk)` : ""}` : `in ${prefEn(p) || "Tokyo"}`,
    stEn: stShort || prefEn(p) || "Tokyo",
    price: buy ? man(p.price || 0) : `${man(+p.rent || 0)}/th\xE1ng`,
    priceEn: buy ? yenEn2(p.price) : `${yenEn2(p.rent)}/month`,
    kanri: (+p.kanri || 0) + (+p.monthly_extra || 0) ? ` + ph\xED QL ${yenJa2((+p.kanri || 0) + (+p.monthly_extra || 0))}` : "",
    kanriEn: (+p.kanri || 0) + (+p.monthly_extra || 0) ? ` + ${yenEn2((+p.kanri || 0) + (+p.monthly_extra || 0))} fee` : "",
    perks: [p.zero_initial && "0\u5186 \u0111\u1EA7u v\xE0o (kh\xF4ng c\u1ECDc, kh\xF4ng l\u1EC5)", p.furnished && "c\xF3 s\u1EB5n \u0111\u1ED3", p.foreigner_ok && "nh\u1EADn ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i", p.pet_ok && "nu\xF4i th\xFA c\u01B0ng \u0111\u01B0\u1EE3c"].filter(Boolean),
    perksEn: perksEn(p),
    hlEn: highlightsEn(p).slice(0, 3),
    size: p.size_m2 ? `${p.size_m2}\u33A1` : "",
    hl: highlights(p).slice(0, 3)
  };
}
var contactVi = () => `\u{1F4E9} Inbox tr\u1EF1c ti\u1EBFp cho m\xECnh \u0111\u1EC3 \u0111\u01B0\u1EE3c t\u01B0 v\u1EA5n:
\u{1F4AC} ${AGENT.messenger} \xB7 Zalo ${AGENT.zalo}
\u{1F310} ${WEB}
${MORE_VI}`;
var SUPPORT_VI = "\u{1F91D} H\u1ED7 tr\u1EE3 ti\u1EBFng Vi\u1EC7t t\u1EEB A\u2013Z: \u0111i xem nh\xE0, \u0111\u1ECDc h\u1EE3p \u0111\u1ED3ng, h\u1ED3 s\u01A1 \u5BE9\u67FB, \u0111\u1EBFn ng\xE0y nh\u1EADn ch\xECa kho\xE1.";
var contactEn = () => `\u{1F4E9} Message me directly (English \xB7 Ti\u1EBFng Vi\u1EC7t \xB7 \u65E5\u672C\u8A9E): ${AGENT.messenger}
\u{1F310} ${WEB}/en/
${MORE_EN}`;
var SUPPORT_EN2 = "\u{1F91D} English support from viewing to key handover: application, screening (\u5BE9\u67FB), guarantor company and contract.";
function groupPost(p, style = "simple", lang = "vi", variant = 0) {
  const f = facts(p);
  if (style === "simple") return tidy(simplePost(p, f, lang));
  return tidy(lang === "en" ? groupPostEn(p, f, style, variant) : groupPostVi(p, f, style, variant));
}
var yenVi = (n) => `${Math.round(+n || 0).toLocaleString("de-DE")} y\xEAn`;
var manShort = (n) => String(Math.round((+n || 0) / 1e3) / 10).replace(".", ",");
function simplePost(p, f, lang) {
  const src = [p.notes, p.source_text, p.highlights].filter(Boolean).join(" \n ");
  const free = (src.match(/フリーレント\s*(\d)\s*(?:ヶ月|か月|ヵ月|カ月)/) || [])[1];
  const guarantor = /保証会社/.test(src);
  const now = /即入居|即入可|即時/.test(src);
  const pref = prefEn(p), area = f.stShort || pref || "Tokyo";
  const fee = (+p.kanri || 0) + (+p.monthly_extra || 0);
  const shiki = +p.shiki || 0, rei = +p.rei || 0;
  const mo = (m, en) => en ? `${m} month${m > 1 ? "s" : ""}` : `${m} th\xE1ng`;
  const hl = (lang === "en" ? f.hlEn : f.hl).slice(0, 2);
  if (lang === "en") {
    const stEn = (() => {
      const r = stationRoma(p);
      return /^[A-Z]/.test(r) ? r.charAt(0) + r.slice(1).toLowerCase() : "";
    })();
    return [
      `\u{1F4B4} ${yenEn2((+p.rent || 0) + fee)}/MONTH ALL-IN${p.walk_min ? ` \xB7 \u{1F689} ${p.walk_min} MIN TO ${stEn ? stEn.toUpperCase() + " " : ""}STATION` : ""}`,
      `\u{1F3E0} ${p.layout || "Room"}${p.size_m2 ? ` ${p.size_m2}m\xB2` : ""} \u2013 ${stEn ? stEn + (pref ? `, ${pref}` : "") : (/[A-Za-z]/.test(area) && area !== pref ? `${area}, ` : "") + (pref || "Japan")}`,
      free ? `\u{1F381} ${free} MONTH${free > 1 ? "S" : ""} FREE RENT` : "",
      `\u{1F9FE} Rent ${yenEn2(p.rent)}${fee ? ` + ${yenEn2(fee)} fee` : ""}`,
      p.zero_initial ? "\u{1F193} No deposit, no key money" : `\u{1F4B0} Deposit ${shiki ? mo(shiki, 1) : "0"} \xB7 Key money ${rei ? mo(rei, 1) : "0"}`,
      p.foreigner_ok ? "\u{1F30F} Foreigners welcome" : "",
      guarantor ? "\u{1F6E1}\uFE0F No personal guarantor needed (guarantor company)" : "",
      p.furnished ? "\u{1F6CB}\uFE0F Furnished" : "",
      p.pet_ok ? "\u{1F43E} Pets OK" : "",
      ...hl.map((h) => `\u2728 ${h}`),
      now ? "\u{1F511} Move in right away!" : "",
      "\u{1F4AC} Message me now for details and help applying!",
      `\u{1F3E2} ${COMPANY.name_en}`
    ].filter(Boolean).join("\n");
  }
  return [
    `\u{1F3E0} PH\xD2NG ${(p.layout || "").toUpperCase()} CH\u1EC8 ${manShort(p.rent)} MAN \u2013 ${area.toUpperCase()}${pref && pref !== area ? `, ${pref.toUpperCase()}` : ""}`.replace(/\s+/g, " "),
    free ? `\u{1F381} FREE ${free} TH\xC1NG` : "",
    f.stShort ? `\u{1F689} Ga ${f.stShort} \u2013 ${p.walk_min ? `\u0111i b\u1ED9 ${p.walk_min} ph\xFAt` : "g\u1EA7n ga"}` : "",
    `\u{1F4B4} Ti\u1EC1n nh\xE0: ${yenVi(p.rent)}${fee ? ` + ph\xED ${yenVi(fee)}` : ""}/th\xE1ng`,
    `\u{1F4D0} Ph\xF2ng ${p.layout || ""}${p.size_m2 ? ` \u2013 ${String(p.size_m2).replace(".", ",")}m\xB2` : ""}`.replace(/\s+–/, " \u2013"),
    p.zero_initial ? "\u{1F193} Kh\xF4ng c\u1ECDc, kh\xF4ng l\u1EC5" : `\u{1F4B0} C\u1ECDc ${shiki ? mo(shiki) : "0"} \xB7 L\u1EC5 ${rei ? mo(rei) : "0"}`,
    p.foreigner_ok ? "\u{1F30F} Nh\u1EADn ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i" : "",
    guarantor ? "\u{1F6E1}\uFE0F Kh\xF4ng c\u1EA7n ng\u01B0\u1EDDi b\u1EA3o l\xE3nh c\xE1 nh\xE2n" : "",
    p.furnished ? "\u{1F6CB}\uFE0F C\xF3 s\u1EB5n \u0111\u1ED3" : "",
    p.pet_ok ? "\u{1F43E} Nu\xF4i th\xFA c\u01B0ng \u0111\u01B0\u1EE3c" : "",
    ...hl.map((h) => `\u2728 ${h}`),
    now ? "\u{1F511} C\xF3 th\u1EC3 v\xE0o \u1EDF ngay!" : "",
    "\u{1F4AC} Inbox ngay \u0111\u1EC3 \u0111\u01B0\u1EE3c t\u01B0 v\u1EA5n v\xE0 h\u1ED7 tr\u1EE3 \u0111\u0103ng k\xFD nh\xE0 nh\xE9!",
    `\u{1F3E2} ${COMPANY.name}`
  ].filter(Boolean).join("\n");
}
function groupPostVi(p, f, style, variant) {
  const bullets = [`\u{1F4B4} ${f.buy ? "Gi\xE1" : "Ti\u1EC1n nh\xE0"}: ${f.price}${f.kanri}`, !f.buy ? `\u{1F4B0} Chi ph\xED v\xE0o nh\xE0 ch\u1EC9 kho\u1EA3ng ${man(f.ic.total)}` : "", f.size ? `\u{1F3E0} ${f.lay} \xB7 ${f.size}${p.built_year ? ` \xB7 x\xE2y n\u0103m ${p.built_year}` : ""}` : "", f.perks.length ? `\u2705 ${cap(f.perks.join(" \xB7 "))}` : "", ...f.hl.map((h) => `\u2728 ${h}`)].filter(Boolean);
  const suits = `\u{1F3AF} H\u1EE3p v\u1EDBi: ${suitsVi(p)}`;
  switch (style) {
    case "short":
      return [`\u{1F3E0} ${f.lay} ${f.where} \xB7 ${f.price}`, [f.size, ...f.perks.slice(0, 2)].filter(Boolean).join(" \xB7 "), `Inbox tr\u1EF1c ti\u1EBFp m\xECnh: ${AGENT.messenger} \xB7 Zalo ${AGENT.zalo} \xB7 ${WEB}`, "C\xF2n nhi\u1EC1u c\u0103n kh\xE1c \u1EDF khu v\u1EF1c Kanto (Tokyo \xB7 Saitama \xB7 Chiba \xB7 Kanagawa).", LS].filter(Boolean).join("\n");
    case "hook": {
      const q = [`\u0110ang t\xECm nh\xE0 quanh ${f.stShort || "Tokyo"}${!f.buy && p.rent ? ` t\u1EA7m ${man(+p.rent)}` : ""}? \u{1F440}`, `Ai c\u1EA7n ${f.lay} ${f.where} kh\xF4ng \u1EA1? \u{1F64B}`, `${f.stShort || "Tokyo"} c\xF3 c\u0103n n\xE0y m\u1EDBi c\u1EADp nh\u1EADt, b\u1EA1n n\xE0o \u0111ang t\xECm xem th\u1EED nh\xE9 \u{1F447}`][variant % 3];
      return [q, "", ...bullets, suits, "", `\u{1F449} B\xECnh lu\u1EADn "xem" ho\u1EB7c inbox, m\xECnh g\u1EEDi th\xEAm \u1EA3nh, s\u01A1 \u0111\u1ED3 v\xE0 l\u1ECBch xem nh\xE0.`, SUPPORT_VI, "", contactVi(), LS].join("\n");
    }
    case "cost": {
      if (f.buy) return groupPostVi(p, f, "std", variant);
      return [
        `\u{1F3E0} ${f.lay} ${f.where}: chi ph\xED r\xF5 r\xE0ng t\u1EEBng kho\u1EA3n \u{1F447}`,
        `Ti\u1EC1n nh\xE0: ${yenJa2(p.rent)}${f.kanri}/th\xE1ng`,
        "",
        "Chi ph\xED v\xE0o nh\xE0 (\u01B0\u1EDBc t\xEDnh):",
        ...f.ic.items.map(([k, v]) => `\u2022 ${k}: ${yenJa2(v)}`),
        `= T\u1ED5ng kho\u1EA3ng ${man(f.ic.total)}`,
        "",
        f.perks.length ? `\u2705 ${cap(f.perks.join(" \xB7 "))}` : "",
        "Chi ph\xED th\u1EF1c t\u1EBF t\xF9y ng\xE0y v\xE0o \u1EDF v\xE0 c\xF4ng ty b\u1EA3o l\xE3nh, m\xECnh b\xE1o ch\xEDnh x\xE1c khi b\u1EA1n ch\u1ECDn c\u0103n.",
        contactVi(),
        LS
      ].join("\n").replace(/\n{3,}/g, "\n\n");
    }
    case "student":
      return [
        `\u{1F393} C\u0103n h\u1EE3p cho du h\u1ECDc sinh: ${f.lay} ${f.where}`,
        ...bullets,
        "- M\xECnh h\u01B0\u1EDBng d\u1EABn gi\u1EA5y t\u1EDD cho du h\u1ECDc sinh (th\u1EBB h\u1ECDc sinh, gi\u1EA5y nh\u1EADp h\u1ECDc, ng\u01B0\u1EDDi li\xEAn h\u1EC7 kh\u1EA9n c\u1EA5p) v\xE0 ch\u1ECDn c\xF4ng ty b\u1EA3o l\xE3nh ph\xF9 h\u1EE3p",
        "H\u1ED7 tr\u1EE3 ti\u1EBFng Vi\u1EC7t t\u1EEB l\xFAc xem nh\xE0 \u0111\u1EBFn khi nh\u1EADn ch\xECa kh\xF3a.",
        contactVi(),
        LS
      ].join("\n");
    case "family":
      return [
        `\u{1F468}\u200D\u{1F469}\u200D\u{1F467} C\u0103n cho 2 ng\u01B0\u1EDDi ho\u1EB7c gia \u0111\xECnh: ${f.lay}${f.size ? ` ${f.size}` : ""} ${f.where}`,
        ...bullets,
        "- M\xECnh h\u1ED7 tr\u1EE3 xem khu v\u1EF1c s\u1ED1ng, tr\u01B0\u1EDDng h\u1ECDc, si\xEAu th\u1ECB quanh nh\xE0 v\xE0 gi\u1EA3i th\xEDch h\u1EE3p \u0111\u1ED3ng b\u1EB1ng ti\u1EBFng Vi\u1EC7t",
        contactVi(),
        LS
      ].join("\n");
    case "moving":
      return [
        "\u{1F4E6} S\u1EAFp h\u1EBFt h\u1EE3p \u0111\u1ED3ng, chuy\u1EC3n vi\u1EC7c ho\u1EB7c chu\u1EA9n b\u1ECB chuy\u1EC3n nh\xE0?",
        `M\xECnh \u0111ang c\xF3 ${f.lay} ${f.where}, ${f.price}${!f.buy ? `, v\xE0o nh\xE0 kho\u1EA3ng ${man(f.ic.total)}` : ""}.`,
        f.perks.length ? `\u2705 ${cap(f.perks.join(" \xB7 "))}` : "",
        "Ngo\xE0i c\u0103n n\xE0y m\xECnh t\xECm theo khu v\u1EF1c v\xE0 ng\xE2n s\xE1ch c\u1EE7a b\u1EA1n, t\xEDnh tr\u01B0\u1EDBc chi ph\xED chuy\u1EC3n v\xE0 h\u1EB9n xem cu\u1ED1i tu\u1EA7n.",
        contactVi(),
        LS
      ].filter(Boolean).join("\n");
    default: {
      const opens = [hookVi(p), `G\u1EEDi c\xE1c b\u1EA1n \u0111ang t\xECm nh\xE0 quanh ${f.stShort || "Tokyo"}: ${f.lay} ${f.price}, m\xECnh v\u1EEBa ki\u1EC3m tra c\xF2n tr\u1ED1ng \u{1F3E0}`, `C\u0103n m\u1EDBi c\u1EADp nh\u1EADt h\xF4m nay \u{1F3E0} ${f.lay} \xB7 ${f.where} \u2014 ai \u0111ang t\xECm khu n\xE0y xem th\u1EED nh\xE9 \u{1F447}`];
      return [opens[variant % opens.length], "", ...bullets, suits, "", SUPPORT_VI, "", contactVi(), LS].join("\n");
    }
  }
}
function groupPostEn(p, f, style, variant) {
  const lay = p.layout || (f.buy ? "Home" : "Apartment");
  const bullets = [
    `\u{1F4B4} ${f.buy ? "Price" : "Rent"}: ${f.priceEn}${f.buy ? "" : f.kanriEn}`,
    !f.buy ? `\u{1F4B0} Move-in cost: approx. ${yenEn2(f.ic.total)} (one-time, estimate)` : "",
    `\u{1F3E0} ${[lay, p.size_m2 && `${p.size_m2} m\xB2`, p.floor, p.built_year && `built ${p.built_year}`].filter(Boolean).join(" \xB7 ")}`,
    f.perksEn.length ? `\u2705 ${f.perksEn.join(" \xB7 ")}` : "",
    ...f.hlEn.map((h) => `\u2728 ${h}`)
  ].filter(Boolean);
  const suits = `\u{1F465} Great for: ${suitsEn(p)}`;
  switch (style) {
    case "short":
      return [
        `\u{1F3E0} ${lay} ${f.whereEn} \xB7 ${f.priceEn}`,
        [p.size_m2 && `${p.size_m2} m\xB2`, ...f.perksEn.slice(0, 2)].filter(Boolean).join(" \xB7 "),
        !f.buy ? `Move-in approx. ${yenEn2(f.ic.total)} (one-time).` : "",
        `\u{1F4E9} Message me: ${AGENT.messenger} \xB7 ${WEB}/en/`,
        "More homes across Tokyo, Saitama, Chiba and Kanagawa.",
        LS
      ].filter(Boolean).join("\n");
    case "hook": {
      const q = [
        `Looking for a place ${f.whereEn}${!f.buy && p.rent ? ` for around ${yenEn2(p.rent)}/month` : ""}? \u{1F440}`,
        `Moving soon? This ${lay} ${f.whereEn} just opened up \u{1F64B}`,
        `Anyone house-hunting around ${f.stEn}? Fresh listing today \u{1F447}`
      ][variant % 3];
      return [q, "", ...bullets, suits, "", `\u{1F449} Comment "info" or message me and I'll send more photos, the floor plan and viewing times.`, SUPPORT_EN2, "", contactEn(), LS].join("\n");
    }
    case "cost":
      if (f.buy) return groupPostEn(p, f, "std", variant);
      return [
        `\u{1F3E0} ${lay} ${f.whereEn}: every move-in cost, upfront \u{1F447}`,
        `Rent: ${yenEn2(p.rent)}${f.kanriEn}/month`,
        "",
        "Move-in costs (estimate):",
        ...f.ic.items.map(([k, v]) => `\u2022 ${COST_EN[["Ti\u1EC1n c\u1ECDc", "Ti\u1EC1n l\u1EC5", "Ph\xED m\xF4i gi\u1EDBi", "Ti\u1EC1n nh\xE0 th\xE1ng \u0111\u1EA7u", "B\u1EA3o l\xE3nh", "B\u1EA3o hi\u1EC3m"].findIndex((x) => k.startsWith(x))] || k}: ${yenEn2(v)}`),
        `= About ${yenEn2(f.ic.total)} in total`,
        "",
        f.perksEn.length ? `\u2705 ${f.perksEn.join(" \xB7 ")}` : "",
        "No hidden extras: the exact amount depends on your move-in date and guarantor company, and I'll confirm it in writing before you apply.",
        "",
        contactEn(),
        LS
      ].join("\n").replace(/\n{3,}/g, "\n\n");
    case "student":
      return [
        `\u{1F393} Student-friendly: ${lay} ${f.whereEn}`,
        "",
        ...bullets,
        "",
        "\u{1F4DD} Students are welcome to apply. I'll guide you through the documents (residence card, student ID, enrollment certificate, emergency contact) and suggest a guarantor company that works with students.",
        SUPPORT_EN2,
        "",
        contactEn(),
        LS
      ].join("\n");
    case "family":
      return [
        `\u{1F468}\u200D\u{1F469}\u200D\u{1F467} Room for two or a family: ${lay}${p.size_m2 ? ` \xB7 ${p.size_m2} m\xB2` : ""} ${f.whereEn}`,
        "",
        ...bullets,
        "",
        "\u{1F3EB} I can check the neighbourhood with you (schools, supermarkets, commute) and explain the contract in plain English.",
        "",
        contactEn(),
        LS
      ].join("\n");
    case "moving":
      return [
        "\u{1F4E6} Contract ending, changing jobs or planning a move?",
        `I have a ${lay} ${f.whereEn} at ${f.priceEn}${!f.buy ? `, move-in approx. ${yenEn2(f.ic.total)}` : ""}.`,
        f.perksEn.length ? `\u2705 ${f.perksEn.join(" \xB7 ")}` : "",
        "Not the right fit? Tell me your area, budget and move-in date. I'll shortlist options, estimate every cost upfront and set up weekend viewings.",
        "",
        contactEn(),
        LS
      ].filter((l, i) => l !== "" || i > 0).join("\n");
    default: {
      const opens = [
        hookEn(p),
        `Looking for a place around ${f.stEn}? ${lay} \xB7 ${f.priceEn}, just confirmed available \u{1F3E0}`,
        `New listing today \u{1F3E0} ${lay} \xB7 ${f.whereEn} \xB7 ${f.priceEn}${p.foreigner_ok ? " \xB7 foreigners welcome" : ""}`
      ];
      return [opens[variant % opens.length], "", ...bullets, suits, "", SUPPORT_EN2, "", contactEn(), LS].join("\n");
    }
  }
}
var POST_IDEAS = [
  {
    id: "cost",
    title: "Chi ph\xED ban \u0111\u1EA7u khi thu\xEA nh\xE0",
    vi: `\u{1F4A1} Thu\xEA nh\xE0 \u1EDF Nh\u1EADt c\u1EA7n chu\u1EA9n b\u1ECB bao nhi\xEAu ti\u1EC1n ban \u0111\u1EA7u?
Th\u01B0\u1EDDng kho\u1EA3ng 4\u20136 th\xE1ng ti\u1EC1n nh\xE0, g\u1ED3m:
\u2022 \u6577\u91D1 (ti\u1EC1n c\u1ECDc): 0\u20132 th\xE1ng, khi tr\u1EA3 nh\xE0 tr\u1EEB chi ph\xED s\u1EEDa ch\u1EEFa r\u1ED3i ho\xE0n l\u1EA1i ph\u1EA7n c\xF2n
\u2022 \u793C\u91D1 (ti\u1EC1n l\u1EC5): 0\u20132 th\xE1ng, kh\xF4ng ho\xE0n l\u1EA1i
\u2022 \u4EF2\u4ECB\u624B\u6570\u6599 (ph\xED m\xF4i gi\u1EDBi): t\u1ED1i \u0111a 1 th\xE1ng + thu\u1EBF
\u2022 Ti\u1EC1n nh\xE0 th\xE1ng \u0111\u1EA7u (v\xE0 ti\u1EC1n ng\xE0y l\u1EBB c\u1EE7a th\xE1ng v\xE0o \u1EDF)
\u2022 \u4FDD\u8A3C\u4F1A\u793E (c\xF4ng ty b\u1EA3o l\xE3nh): th\u01B0\u1EDDng 50\u2013100% ti\u1EC1n nh\xE0 1 th\xE1ng
\u2022 B\u1EA3o hi\u1EC3m h\u1ECFa ho\u1EA1n, thay kh\xF3a: kho\u1EA3ng 3\u20135 man
V\xED d\u1EE5 c\u0103n 6 man/th\xE1ng: chu\u1EA9n b\u1ECB kho\u1EA3ng 25\u201335 man.
Hi\u1EC7n c\xF3 nhi\u1EC1u c\u0103n 0 c\u1ECDc 0 l\u1EC5 gi\xFAp gi\u1EA3m m\u1EA1nh chi ph\xED ban \u0111\u1EA7u. B\u1EA1n mu\u1ED1n t\xEDnh cho c\u0103n c\u1EE5 th\u1EC3 th\xEC nh\u1EAFn m\xECnh nh\xE9.`,
    en: `\u{1F4A1} Renting in Japan: how much cash do you actually need upfront? \u{1F447}
Usually 4\u20136 months of rent, made up of:
\u2022 Deposit (shikikin): 0\u20132 months, refunded minus repair costs when you move out
\u2022 Key money (reikin): 0\u20132 months, not refunded
\u2022 Agency fee: up to 1 month + tax
\u2022 First month's rent (plus the days left in your move-in month)
\u2022 Guarantor company: usually 50\u2013100% of one month's rent
\u2022 Fire insurance and lock change: about \xA530,000\u201350,000
Example: for a \xA560,000/month apartment, prepare about \xA5250,000\u2013350,000.
Good news: many apartments now have no deposit and no key money. Send me a listing (or your area and budget) and I'll break down the exact cost for you.`
  },
  {
    id: "docs",
    title: "Gi\u1EA5y t\u1EDD n\u1ED9p h\u1ED3 s\u01A1 \u5BE9\u67FB",
    vi: `\u{1F4CB} Ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i thu\xEA nh\xE0 \u1EDF Nh\u1EADt c\u1EA7n chu\u1EA9n b\u1ECB gi\u1EA5y t\u1EDD g\xEC \u0111\u1EC3 n\u1ED9p h\u1ED3 s\u01A1 (\u5BE9\u67FB)?
\u2022 Th\u1EBB ngo\u1EA1i ki\u1EC1u (\u5728\u7559\u30AB\u30FC\u30C9) ch\u1EE5p 2 m\u1EB7t
\u2022 H\u1ED9 chi\u1EBFu
\u2022 Gi\u1EA5y t\u1EDD thu nh\u1EADp: \u6E90\u6CC9\u5FB4\u53CE\u7968 ho\u1EB7c 3 th\xE1ng \u7D66\u4E0E\u660E\u7D30, ho\u1EB7c gi\u1EA5y x\xE1c nh\u1EADn vi\u1EC7c l\xE0m (\u5185\u5B9A\u901A\u77E5\u66F8)
\u2022 Du h\u1ECDc sinh: th\u1EBB h\u1ECDc sinh, gi\u1EA5y x\xE1c nh\u1EADn \u0111ang h\u1ECDc
\u2022 S\u1ED1 \u0111i\u1EC7n tho\u1EA1i Nh\u1EADt \u0111ang d\xF9ng \u0111\u01B0\u1EE3c
\u2022 Ng\u01B0\u1EDDi li\xEAn h\u1EC7 kh\u1EA9n c\u1EA5p (\u7DCA\u6025\u9023\u7D61\u5148)
M\u1EB9o nh\u1ECF: visa c\xF2n d\u01B0\u1EDBi 6 th\xE1ng th\xEC n\xEAn gia h\u1EA1n tr\u01B0\u1EDBc; \u0111i\u1EC1n t\xEAn, \u0111\u1ECBa ch\u1EC9 \u0111\xFAng nh\u01B0 th\u1EBB ngo\u1EA1i ki\u1EC1u; tr\u1EA3 l\u1EDDi \u0111i\u1EC7n tho\u1EA1i c\u1EE7a c\xF4ng ty b\u1EA3o l\xE3nh.
C\u1EA7n m\xECnh xem tr\u01B0\u1EDBc h\u1ED3 s\u01A1 th\xEC nh\u1EAFn nh\xE9.`,
    en: `\u{1F4CB} Applying for an apartment in Japan as a foreigner? Here's the document checklist for the screening (\u5BE9\u67FB) \u2705
\u2022 Residence card (\u5728\u7559\u30AB\u30FC\u30C9), both sides
\u2022 Passport
\u2022 Proof of income: withholding slip (\u6E90\u6CC9\u5FB4\u53CE\u7968) or 3 months of payslips, or a job offer letter
\u2022 Students: student ID and enrollment certificate
\u2022 A working Japanese phone number
\u2022 An emergency contact (\u7DCA\u6025\u9023\u7D61\u5148)
Tips: renew your visa first if it has less than 6 months left, write your name and address exactly as on your residence card, and answer calls from the guarantor company.
Want a second pair of eyes before you apply? Message me and I'll check your documents for free.`
  },
  {
    id: "zero",
    title: "C\u0103n 0\u5186 \u0111\u1EA7u v\xE0o l\xE0 g\xEC",
    vi: `\u{1F3F7} "0\u5186 \u0111\u1EA7u v\xE0o" (\u521D\u671F\u8CBB\u75280\u5186) l\xE0 g\xEC? C\xF3 th\u1EADt kh\xF4ng?
Th\u01B0\u1EDDng ngh\u0129a l\xE0 0 c\u1ECDc (\u6577\u91D10) v\xE0 0 l\u1EC5 (\u793C\u91D10), c\xF3 c\u0103n c\xF2n mi\u1EC5n ti\u1EC1n nh\xE0 th\xE1ng \u0111\u1EA7u ho\u1EB7c ph\xED m\xF4i gi\u1EDBi.
Nh\u01B0ng b\u1EA1n v\u1EABn n\xEAn h\u1ECFi k\u1EF9:
\u2022 V\u1EABn ph\u1EA3i tr\u1EA3 c\xF4ng ty b\u1EA3o l\xE3nh, b\u1EA3o hi\u1EC3m, c\xF3 khi c\u1EA3 ti\u1EC1n nh\xE0 th\xE1ng \u0111\u1EA7u
\u2022 Kh\xF4ng c\xF3 c\u1ECDc n\xEAn khi tr\u1EA3 nh\xE0 th\u01B0\u1EDDng t\xEDnh ph\xED d\u1ECDn d\u1EB9p (\u9000\u53BB\u6642\u30AF\u30EA\u30FC\u30CB\u30F3\u30B0\u8CBB)
\u2022 Nhi\u1EC1u c\u0103n c\xF3 ph\xED ph\u1EA1t n\u1EBFu \u1EDF d\u01B0\u1EDBi 1 n\u0103m (\u77ED\u671F\u89E3\u7D04\u9055\u7D04\u91D1)
M\xECnh lu\xF4n g\u1EEDi b\u1EA3ng chi ph\xED t\u1EEBng kho\u1EA3n tr\u01B0\u1EDBc khi b\u1EA1n quy\u1EBFt \u0111\u1ECBnh. C\u1EA7n t\xECm c\u0103n 0\u5186 khu n\xE0o th\xEC nh\u1EAFn m\xECnh nh\xE9.`,
    en: `\u{1F3F7} "\xA50 move-in" (\u521D\u671F\u8CBB\u75280\u5186): too good to be true? Here's what it really means \u{1F447}
Usually no deposit and no key money; some places also waive the first month's rent or the agency fee.
Things to check:
\u2022 You still pay the guarantor company, insurance, and sometimes the first month's rent
\u2022 With no deposit, a cleaning fee is usually charged when you move out
\u2022 Many have a penalty if you leave within 1 year (\u77ED\u671F\u89E3\u7D04\u9055\u7D04\u91D1)
I always send a full cost breakdown before you decide. Tell me the area and I'll look for \xA50 move-in options.`
  },
  {
    id: "scam",
    title: "D\u1EA5u hi\u1EC7u l\u1EEBa \u0111\u1EA3o thu\xEA nh\xE0",
    vi: `\u26A0\uFE0F C\u1EA3nh gi\xE1c l\u1EEBa \u0111\u1EA3o thu\xEA nh\xE0 tr\xEAn m\u1EA1ng x\xE3 h\u1ED9i
D\u1EA5u hi\u1EC7u th\u01B0\u1EDDng g\u1EB7p:
\u2022 \u0110\xF2i chuy\u1EC3n ti\u1EC1n c\u1ECDc tr\u01B0\u1EDBc khi xem nh\xE0 ho\u1EB7c tr\u01B0\u1EDBc khi k\xFD h\u1EE3p \u0111\u1ED3ng
\u2022 Kh\xF4ng c\xF3 t\xEAn c\xF4ng ty, kh\xF4ng c\xF3 s\u1ED1 gi\u1EA5y ph\xE9p \u5B85\u5EFA\u696D
\u2022 Gi\xE1 th\u1EA5p b\u1EA5t th\u01B0\u1EDDng so v\u1EDBi khu v\u1EF1c
\u2022 Ch\u1EC9 li\xEAn l\u1EA1c qua chat, kh\xF4ng g\u1EB7p, kh\xF4ng c\xF3 v\u0103n ph\xF2ng
C\xE1ch t\u1EF1 b\u1EA3o v\u1EC7:
\u2022 H\u1ECFi t\xEAn c\xF4ng ty v\xE0 s\u1ED1 gi\u1EA5y ph\xE9p, tra tr\xEAn trang c\u1EE7a B\u1ED9 \u0110\u1EA5t \u0111ai (\u56FD\u571F\u4EA4\u901A\u7701)
\u2022 Ch\u1EC9 chuy\u1EC3n ti\u1EC1n v\xE0o t\xE0i kho\u1EA3n c\xF4ng ty sau khi nghe gi\u1EA3i th\xEDch h\u1EE3p \u0111\u1ED3ng (\u91CD\u8981\u4E8B\u9805\u8AAC\u660E)
\u2022 Gi\u1EEF l\u1EA1i h\xF3a \u0111\u01A1n, h\u1EE3p \u0111\u1ED3ng
Chia s\u1EBB \u0111\u1EC3 b\u1EA1n b\xE8 c\xF9ng bi\u1EBFt nh\xE9 \u{1F64F}`,
    en: `\u26A0\uFE0F Rental scams are everywhere on social media. Know the red flags before you send any money \u{1F6A9}
Common signs:
\u2022 Asking you to send a deposit before viewing or before signing
\u2022 No company name and no real estate license number (\u5B85\u5EFA\u696D)
\u2022 Price far below the area average
\u2022 Contact only by chat, no office, no meeting
How to stay safe:
\u2022 Ask for the company name and license number and check it on the MLIT (\u56FD\u571F\u4EA4\u901A\u7701) website
\u2022 Only pay to the company's account after the official contract explanation (\u91CD\u8981\u4E8B\u9805\u8AAC\u660E)
\u2022 Keep every receipt and contract
Please share so your friends stay safe too \u{1F64F}`
  },
  {
    id: "layout",
    title: "\u0110\u1ECDc s\u01A1 \u0111\u1ED3 1R/1K/1DK/1LDK",
    vi: `\u{1F4D0} \u0110\u1ECDc nhanh s\u01A1 \u0111\u1ED3 nh\xE0 Nh\u1EADt
\u2022 1R: 1 ph\xF2ng, b\u1EBFp chung trong ph\xF2ng
\u2022 1K: 1 ph\xF2ng + b\u1EBFp ri\xEAng (c\xF3 c\u1EEDa ng\u0103n)
\u2022 1DK: 1 ph\xF2ng + b\u1EBFp \u0103n kho\u1EA3ng 6\u20139 chi\u1EBFu
\u2022 1LDK: 1 ph\xF2ng ng\u1EE7 + ph\xF2ng kh\xE1ch b\u1EBFp t\u1EEB 8 chi\u1EBFu tr\u1EDF l\xEAn
\u2022 \u5E16 (chi\u1EBFu): kho\u1EA3ng 1,62\u33A1; \u6D0B\u5BA4 = ph\xF2ng s\xE0n g\u1ED7, \u548C\u5BA4 = ph\xF2ng chi\u1EBFu tatami
\u2022 UB: ph\xF2ng t\u1EAFm li\u1EC1n kh\u1ED1i; \u30D0\u30B9\u30FB\u30C8\u30A4\u30EC\u5225: t\u1EAFm v\xE0 toilet t\xE1ch ri\xEAng
M\u1ED9t ng\u01B0\u1EDDi th\u01B0\u1EDDng h\u1EE3p 1K 20\u201325\u33A1, hai ng\u01B0\u1EDDi n\xEAn t\u1EEB 1LDK. G\u1EEDi s\u01A1 \u0111\u1ED3 c\u0103n b\u1EA1n \u0111ang xem, m\xECnh gi\u1EA3i th\xEDch gi\xFAp nh\xE9.`,
    en: `\u{1F4D0} 1R, 1K, 1DK, 1LDK\u2026 confused? Here's how to read Japanese floor plans in 30 seconds \u{1F447}
\u2022 1R: one room, kitchen inside the room
\u2022 1K: one room + separate kitchen (with a door)
\u2022 1DK: one room + dining kitchen of about 6\u20139 tatami
\u2022 1LDK: one bedroom + living/dining/kitchen of 8+ tatami
\u2022 \u5E16 (j\u014D): about 1.62 m\xB2; \u6D0B\u5BA4 = western room, \u548C\u5BA4 = tatami room
\u2022 UB: unit bathroom; \u30D0\u30B9\u30FB\u30C8\u30A4\u30EC\u5225: bath and toilet separate
One person usually fits a 1K of 20\u201325 m\xB2; two people are more comfortable in a 1LDK. Send me a floor plan and I'll explain it.`
  },
  {
    id: "moveout",
    title: "Tr\u1EA3 nh\xE0 kh\xF4ng b\u1ECB tr\u1EEB c\u1ECDc",
    vi: `\u{1F511} Tr\u1EA3 nh\xE0 \u1EDF Nh\u1EADt: l\xE0m sao \u0111\u1EC3 kh\xF4ng b\u1ECB tr\u1EEB c\u1ECDc v\xF4 l\xFD?
\u2022 B\xE1o tr\u1EA3 nh\xE0 \u0111\xFAng h\u1EA1n h\u1EE3p \u0111\u1ED3ng (th\u01B0\u1EDDng 1 th\xE1ng tr\u01B0\u1EDBc, \u89E3\u7D04\u4E88\u544A)
\u2022 Ng\xE0y nh\u1EADn nh\xE0: ch\u1EE5p \u1EA3nh, quay video m\u1ECDi v\u1EBFt b\u1EA9n, v\u1EBFt x\u01B0\u1EDBc c\xF3 s\u1EB5n
\u2022 Hao m\xF2n t\u1EF1 nhi\xEAn (gi\u1EA5y d\xE1n t\u01B0\u1EDDng b\u1EA1c m\xE0u, v\u1EBFt \u0111\u1ED3 n\u1ED9i th\u1EA5t) theo h\u01B0\u1EDBng d\u1EABn \u539F\u72B6\u56DE\u5FA9\u30AC\u30A4\u30C9\u30E9\u30A4\u30F3 th\u01B0\u1EDDng do ch\u1EE7 nh\xE0 ch\u1ECBu
\u2022 H\u01B0 h\u1ECFng do m\xECnh (v\u1EBFt thu\u1ED1c l\xE1, l\u1ED7 t\u01B0\u1EDDng, m\u1ED1c do kh\xF4ng lau) th\xEC ng\u01B0\u1EDDi thu\xEA tr\u1EA3
\u2022 D\u1ECDn s\u1EA1ch b\u1EBFp, nh\xE0 t\u1EAFm, m\xE1y l\u1EA1nh tr\u01B0\u1EDBc khi b\xE0n giao
B\u1ECB t\xEDnh ph\xED qu\xE1 cao th\xEC xin b\u1EA3ng chi ti\u1EBFt v\xE0 h\u1ECFi l\u1EA1i. C\u1EA7n h\u1ED7 tr\u1EE3 th\xEC nh\u1EAFn m\xECnh nh\xE9.`,
    en: `\u{1F511} Moving out in Japan? Here's how to get your deposit back without unfair deductions \u{1F447}
\u2022 Give notice on time as per your contract (usually 1 month, \u89E3\u7D04\u4E88\u544A)
\u2022 On move-in day, photograph and film every existing stain or scratch
\u2022 Normal wear and tear (faded wallpaper, furniture marks) is usually the landlord's cost under the \u539F\u72B6\u56DE\u5FA9 guidelines
\u2022 Damage you caused (smoke stains, holes, mold from no cleaning) is paid by the tenant
\u2022 Clean the kitchen, bathroom and air conditioner before handing over
If the bill looks too high, ask for an itemized breakdown. Message me if you need help.`
  },
  {
    id: "furnished",
    title: "Nh\xE0 c\xF3 s\u1EB5n \u0111\u1ED3 h\u1EE3p v\u1EDBi ai",
    vi: `\u{1F6CB} Nh\xE0 c\xF3 s\u1EB5n \u0111\u1ED3 (\u5BB6\u5177\u5BB6\u96FB\u4ED8\u304D) h\u1EE3p v\u1EDBi ai?
H\u1EE3p v\u1EDBi:
\u2022 B\u1EA1n m\u1EDBi sang Nh\u1EADt, ch\u01B0a mu\u1ED1n mua \u0111\u1ED3
\u2022 \u1EDE ng\u1EAFn h\u1EA1n 6 th\xE1ng \u0111\u1EBFn 2 n\u0103m
\u2022 Th\u1EF1c t\u1EADp sinh, k\u1EF9 s\u01B0 chuy\u1EC3n ch\u1ED7 l\xE0m th\u01B0\u1EDDng xuy\xEAn
C\u1EA7n l\u01B0u \xFD:
\u2022 Ti\u1EC1n nh\xE0 th\u01B0\u1EDDng cao h\u01A1n c\u0103n tr\u1ED1ng c\xF9ng khu
\u2022 H\u1ECFi r\xF5 \u0111\u1ED3 n\xE0o c\xF3 s\u1EB5n (m\xE1y gi\u1EB7t, t\u1EE7 l\u1EA1nh, l\xF2 vi s\xF3ng, gi\u01B0\u1EDDng, r\xE8m) v\xE0 t\xECnh tr\u1EA1ng \u0111\u1ED3
\u2022 H\u1ECFi ph\xED internet, ph\xED d\u1ECDn d\u1EB9p khi tr\u1EA3 nh\xE0
C\u1EA7n t\xECm c\u0103n c\xF3 s\u1EB5n \u0111\u1ED3 khu n\xE0o, nh\u1EAFn m\xECnh k\xE8m ng\xE2n s\xE1ch nh\xE9.`,
    en: `\u{1F6CB} Just arrived in Japan? A furnished apartment (\u5BB6\u5177\u5BB6\u96FB\u4ED8\u304D) might be your best first home. Is it right for you? \u{1F447}
Good for:
\u2022 People who just arrived in Japan
\u2022 Stays of 6 months to 2 years
\u2022 Trainees and engineers who change workplaces often
Check first:
\u2022 Rent is usually higher than an unfurnished place in the same area
\u2022 Exactly which items are included (washer, fridge, microwave, bed, curtains) and their condition
\u2022 Internet fees and the cleaning fee when you move out
Tell me your area and budget and I'll find furnished options.`
  },
  {
    id: "buy",
    title: "Mua nh\xE0 khi ch\u01B0a c\xF3 v\u0129nh tr\xFA",
    vi: `\u{1F3E1} Ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i ch\u01B0a c\xF3 v\u0129nh tr\xFA c\xF3 mua nh\xE0 \u1EDF Nh\u1EADt \u0111\u01B0\u1EE3c kh\xF4ng?
\u2022 Mua \u0111\u01B0\u1EE3c: lu\u1EADt Nh\u1EADt kh\xF4ng c\u1EA5m ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i mua nh\xE0 \u0111\u1EA5t
\u2022 Kh\xF3 h\u01A1n \u1EDF kho\u1EA3n vay: nhi\u1EC1u ng\xE2n h\xE0ng \u01B0u ti\xEAn ng\u01B0\u1EDDi c\xF3 v\u0129nh tr\xFA (\u6C38\u4F4F\u6A29)
\u2022 M\u1ED9t s\u1ED1 ng\xE2n h\xE0ng v\u1EABn x\xE9t cho ng\u01B0\u1EDDi c\xF3 visa lao \u0111\u1ED9ng, t\xF9y th\u1EDDi gian \u1EDF Nh\u1EADt, thu nh\u1EADp, c\xF4ng ty, v\xE0 th\u01B0\u1EDDng c\u1EA7n tr\u1EA3 tr\u01B0\u1EDBc nhi\u1EC1u h\u01A1n
\u2022 Ngo\xE0i gi\xE1 nh\xE0, chu\u1EA9n b\u1ECB th\xEAm kho\u1EA3ng 6\u201310% cho thu\u1EBF, ph\xED \u0111\u0103ng k\xFD, m\xF4i gi\u1EDBi, b\u1EA3o hi\u1EC3m
B\u1EA1n mu\u1ED1n bi\u1EBFt m\xECnh \u0111\u1EE7 \u0111i\u1EC1u ki\u1EC7n vay kho\u1EA3ng bao nhi\xEAu, nh\u1EAFn m\xECnh \u0111\u1EC3 t\xEDnh th\u1EED nh\xE9.`,
    en: `\u{1F3E1} Can you buy a home in Japan without permanent residency? Short answer: yes. Here's the catch \u{1F447}
\u2022 Yes: Japanese law does not restrict foreigners from buying property
\u2022 The loan is the hard part: many banks prefer permanent residents (\u6C38\u4F4F\u6A29)
\u2022 Some banks still consider work-visa holders depending on years in Japan, income and employer, usually with a larger down payment
\u2022 On top of the price, budget about 6\u201310% for taxes, registration, agency fees and insurance
Message me if you want a rough estimate of what you could borrow.`
  }
];
var ideaText = (id, lang) => {
  const x = POST_IDEAS.find((i) => i.id === id);
  return x ? x[lang === "en" ? "en" : "vi"] : "";
};

// ../tools/leadrules.js
var lc = (s) => String(s || "").toLowerCase().normalize("NFC");
var flat = (s) => lc(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
var stripNeg = (s) => s.replace(/\b(khong|ko|k|khong phai|not|no)\s+(o ghep|o chung|o cung|share ?house|sharehouse|share|ktx|kts|ky tuc xa|homestay)\b/g, "");
var UNWANTED_KINDS = /* @__PURE__ */ new Set(["share", "ktx", "stay"]);
var NUM_WORD = { mot: 1, hai: 2, ba: 3, bon: 4, nam: 5, sau: 6, bay: 7, tam: 8, chin: 9, muoi: 10, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, vai: 3, may: 3, few: 3, "a few": 3, "couple of": 2, "a couple of": 2 };
var numOf = (s) => {
  s = String(s || "").trim();
  return /^\d+$/.test(s) ? +s : NUM_WORD[s] ?? null;
};
var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
var MON_RE = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
var EDGE = "(?:the\\s+)?(?:early|mid|late|end of|beginning of|start of)?\\s*";
var DAY = "(?:\\s+\\d{1,2}(?:st|nd|rd|th)?)?(?:,?\\s*(20\\d\\d))?";
var EN_RANGE = new RegExp(`\\bfrom\\s+${EDGE}${MON_RE}${DAY}.{0,40}?\\b(?:to|until|till|through)\\s+${EDGE}${MON_RE}${DAY}`);
var VI_RANGE = /\btu\s+(?:(?:ngay\s+)?\d{1,2}\s*\/\s*)?(?:thang\s*)?(\d{1,2})(?:\s*(?:\/|nam)\s*(20\d\d))?.{0,25}?\bden\s+(?:het\s+)?(?:(?:ngay\s+)?\d{1,2}\s*\/\s*)?(?:thang\s*)?(\d{1,2})(?:\s*(?:\/|nam)\s*(20\d\d))?\b/;
var span = (m1, y1, m2, y2) => y1 && y2 ? (+y2 - +y1) * 12 + (m2 - m1) : (m2 - m1 + 12) % 12;
var SHORT_FIXED = /\b(homestay|ngan ngay|ngan han|o tam|thue tam|(o|thue|cho o|nha|phong|can ho) tam thoi|tam thoi (o|thue)|vai (ngay|tuan)|\d+\s*(ngay|tuan|dem)\b|short[- ]?stay|short[- ]term|temporary (stay|housing|accommodation|apartment|room|place)|less than (a|one|1) year|under (a|one|1) year|month[- ]to[- ]month|monthly (apartment|mansion|contract|stay)|weekly (apartment|mansion)|airbnb|few weeks|couple of weeks|\d+\s*weeks?|(one|1|a) semester|duoi (1|mot) nam|chua (den|toi|du) (1|mot) nam|khong (o|thue) (du|duoc|lau) (1|mot) nam|(chuyen|theo|di) cong trinh)\b|短期|マンスリー|ウィークリー|[1一]年未満/;
function isShortTerm(t) {
  if (SHORT_FIXED.test(t)) return true;
  for (const m of t.matchAll(/(?:\b(?:for|only|about|around|approx(?:imately)?|at least|minimum|min|stay(?:ing)?|rent(?:ing)?|lease|contract|period of)\s+(?:of\s+)?|#)(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|a few|few|a couple of|couple of)\s*-?\s*(?:months?|mos|mths?)\b/g)) {
    const n = numOf(m[1]);
    if (n != null && n < 12) return true;
  }
  for (const m of t.matchAll(/\b(?:o|thue|can|tim|chi o)(?:\s+(?:nha|phong|can ho))?\s+(?:khoang|trong|tam|chi|duoc|it nhat)?\s*(\d{1,2}|mot|hai|ba|bon|nam|sau|bay|tam|chin|muoi|vai|may)\s*thang\b(?!\s*(?:tien|luong|nua|toi|sau|truoc|coc|le))/g)) {
    const n = numOf(m[1]);
    if (n != null && n < 12) return true;
  }
  for (const m of t.matchAll(/(\d{1,2})\s*[ヶかカケ]月(?:だけ|のみ|間|程度|ほど)/g)) if (+m[1] < 12) return true;
  const en = t.match(EN_RANGE);
  if (en && !/(move[- ]?in|moving|start(ing)?)\s*$/.test(t.slice(Math.max(0, en.index - 25), en.index))) {
    const n = span(MON[en[1].slice(0, 3)], en[2], MON[en[3].slice(0, 3)], en[4]);
    if (n >= 0 && n < 12) return true;
  }
  const vi = t.match(VI_RANGE);
  if (vi && +vi[1] >= 1 && +vi[1] <= 12 && +vi[3] >= 1 && +vi[3] <= 12 && !/(vao|chuyen vao|nhan nha)\s*$/.test(t.slice(Math.max(0, vi.index - 20), vi.index))) {
    const n = span(+vi[1], vi[2], +vi[3], vi[4]);
    if (n >= 0 && n < 12) return true;
  }
  return false;
}
var KIND_RULES = [
  ["buy", /\b(mua (nha|can ho|chung cu|dat)|vay mua nha)\b|購入|buy (a )?(house|home|apartment)/],
  ["ktx", /\b(ktx|kts|ky tuc xa|ki tuc xa)\b|寮|dorm/],
  ["stay", { test: isShortTerm }],
  ["share", /\b(share ?house|sharehouse|o ghep|ghep phong|o chung|o cung|tim (ban|nguoi) (?:vao )?o|roommate|room ?mate|room ?share|share room)\b|シェアハウス/],
  ["rent", /./]
];
var kindOf = (text) => KIND_RULES.find(([, re]) => re.test(stripNeg(flat(text))))[0];
var PLACES = {
  "Tokyo": ["tokyo", "\u6771\u4EAC"],
  "Saitama": ["saitama", "\u57FC\u7389"],
  "Chiba": ["chiba", "\u5343\u8449"],
  "Kanagawa": ["kanagawa", "\u795E\u5948\u5DDD"],
  "Yokohama": ["yokohama", "\u6A2A\u6D5C"],
  "Kawasaki": ["kawasaki", "\u5DDD\u5D0E"],
  "Osaka": ["osaka", "\u5927\u962A"],
  "Nagoya": ["nagoya", "\u540D\u53E4\u5C4B"],
  "Aichi": ["aichi", "\u611B\u77E5"],
  "Fukuoka": ["fukuoka", "\u798F\u5CA1"],
  "Kyoto": ["kyoto", "\u4EAC\u90FD"],
  "Kobe": ["kobe", "\u795E\u6238"],
  "Hyogo": ["hyogo", "\u5175\u5EAB"],
  "Ibaraki": ["ibaraki", "\u8328\u57CE"],
  "Gunma": ["gunma", "\u7FA4\u99AC"],
  "Tochigi": ["tochigi", "\u6803\u6728"],
  "Shizuoka": ["shizuoka", "\u9759\u5CA1"],
  "Hiroshima": ["hiroshima", "\u5E83\u5CF6"],
  "Sendai": ["sendai", "\u4ED9\u53F0"],
  "Shinjuku": ["shinjuku", "\u65B0\u5BBF"],
  "Ikebukuro": ["ikebukuro", "\u6C60\u888B"],
  "Shibuya": ["shibuya", "\u6E0B\u8C37"],
  "Ueno": ["ueno", "\u4E0A\u91CE"],
  "Akihabara": ["akihabara", "\u79CB\u8449\u539F"],
  "Shin-Okubo": ["shin okubo", "shinokubo", "shin ookubo", "\u65B0\u5927\u4E45\u4FDD"],
  "Okubo": ["okubo", "ookubo", "\u5927\u4E45\u4FDD"],
  "Takadanobaba": ["takadanobaba", "\u9AD8\u7530\u99AC\u5834"],
  "Itabashi": ["itabashi", "\u677F\u6A4B"],
  "Nerima": ["nerima", "\u7DF4\u99AC"],
  "Akabane": ["akabane", "\u8D64\u7FBD"],
  "Oji": ["oji", "\u738B\u5B50"],
  "Kita-Senju": ["kitasenju", "kita senju", "\u5317\u5343\u4F4F"],
  "Adachi": ["adachi", "\u8DB3\u7ACB"],
  "Edogawa": ["edogawa", "\u6C5F\u6238\u5DDD"],
  "Kasai": ["kasai", "\u845B\u897F"],
  "Kinshicho": ["kinshicho", "\u9326\u7CF8\u753A"],
  "Kameido": ["kameido", "\u4E80\u6238"],
  "Funabashi": ["funabashi", "\u8239\u6A4B"],
  "Ichikawa": ["ichikawa", "\u5E02\u5DDD"],
  "Matsudo": ["matsudo", "\u677E\u6238"],
  "Kashiwa": ["kashiwa", "\u67CF"],
  "Kawaguchi": ["kawaguchi", "\u5DDD\u53E3"],
  "Warabi": ["warabi", "\u8568"],
  "Toda": ["toda", "\u6238\u7530"],
  "Omiya": ["omiya", "\u5927\u5BAE"],
  "Urawa": ["urawa", "\u6D66\u548C"],
  "Kawagoe": ["kawagoe", "\u5DDD\u8D8A"],
  "Tokorozawa": ["tokorozawa", "\u6240\u6CA2"],
  "Hachioji": ["hachioji", "\u516B\u738B\u5B50"],
  "Machida": ["machida", "\u753A\u7530"],
  "Tachikawa": ["tachikawa", "\u7ACB\u5DDD"],
  "Shinagawa": ["shinagawa", "\u54C1\u5DDD"],
  "Kamata": ["kamata", "\u84B2\u7530"],
  "Takaido": ["takaido", "\u9AD8\u4E95\u6238"],
  "Nakano": ["nakano", "\u4E2D\u91CE"],
  "Koenji": ["koenji", "\u9AD8\u5186\u5BFA"],
  "Kichijoji": ["kichijoji", "\u5409\u7965\u5BFA"],
  "Tengachaya": ["tengachaya", "\u5929\u4E0B\u8336\u5C4B"],
  "Hanaten": ["hanaten", "\u653E\u51FA"],
  "Tsuruhashi": ["tsuruhashi", "\u9DB4\u6A4B"],
  "Mejiro": ["mejiro", "\u76EE\u767D"],
  "Chiyoda": ["chiyoda", "\u5343\u4EE3\u7530"],
  "Sakai": ["sakai", "\u583A"],
  "Namba": ["namba", "\u96E3\u6CE2"],
  "Umeda": ["umeda", "\u6885\u7530"],
  "Toyota": ["toyota", "\u8C4A\u7530"],
  "Gifu": ["gifu", "\u5C90\u961C"],
  "Mie": ["mie", "\u4E09\u91CD"]
};
function areaOf2(text) {
  const f = flat(text).replace(/[-_.]/g, " "), raw = String(text || "");
  const hits = [];
  for (const [name, keys] of Object.entries(PLACES)) {
    const i = Math.min(...keys.map((k) => {
      const m = /[a-z]/.test(k) ? f.search(new RegExp(`\\b${k}\\b`)) : raw.indexOf(k);
      return m < 0 ? Infinity : m;
    }));
    if (i < Infinity) hits.push([i, name]);
  }
  const ga = (raw.match(/([^\s、,。]{2,6})駅/) || [])[1];
  if (ga && !hits.length) hits.push([0, ga + "\u99C5"]);
  return hits.sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, n]) => n).join(", ");
}
function budgetOf(text) {
  const f = flat(text);
  let m = f.match(/(duoi|toi da|tam|khoang|max|under|<=?|≤)?\s*(\d{1,2}(?:[.,]\d)?)\s*(man|m|万)(?![a-z])/);
  if (m && +m[2].replace(",", ".") >= 2 && +m[2].replace(",", ".") <= 40) return `${m[1] ? /duoi|toi da|max|under|<|≤/.test(m[1]) ? "\u2264 " : "~" : ""}${m[2].replace(".", ",")} man`;
  m = f.match(/(\d{2,3})[.,]?(\d{3})\s*(yen|円|¥)|[¥￥]\s*(\d{2,3})[.,]?(\d{3})/);
  if (m) return `${m[1] || m[4]}.${m[2] || m[5]}\u5186`;
  return "";
}
function peopleOf(text) {
  const f = flat(text);
  const m = f.match(/\b(\d)\s*(nguoi|ng|people|persons|adults|人)\b/) || f.match(/\b(mot|hai|ba|bon)\s+nguoi\b/);
  if (m) return { mot: 1, hai: 2, ba: 3, bon: 4 }[m[1]] || +m[1];
  if (/\b(vo chong|2 vo chong|couple|two adults)\b/.test(f)) return 2;
  return null;
}
function moveInOf(text) {
  const f = flat(text);
  const m = f.match(/\b((dau|giua|cuoi)\s+thang\s*\d{1,2}|thang\s*\d{1,2}(\s*(nam|\/)\s*\d{4})?|tu\s+\d{1,2}\/\d{1,2}|\d{1,2}\/\d{1,2}(\/\d{2,4})?|ngay\s+\d{1,2}(\/\d{1,2})?|asap|cang som cang tot|ngay bay gio|(from|in|mid|early|end of)\s+(january|february|march|april|may|june|july|august|september|october|november|december))\b/);
  return m ? m[0] : "";
}
function extract(text) {
  const raw = String(text || "");
  return {
    area: areaOf2(raw) || null,
    budget: budgetOf(raw) || null,
    people: peopleOf(raw),
    move_in: moveInOf(raw) || null,
    lang: /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(raw) || (flat(raw).match(/\b(can|tim|phong|nha|minh|em|khu|ga|thang|nguoi|o ghep|duoi|tam)\b/g) || []).length >= 2 ? "vi" : /[ぁ-んァ-ン一-龯]/.test(raw) && !/[a-z]{4,}/i.test(raw) ? "ja" : /[a-z]{3,}/i.test(raw) ? "en" : "vi",
    need: raw.replace(/\s+/g, " ").trim().slice(0, 90)
  };
}

// ../tools/geo.js
function travelMin(d, p) {
  if (!isFinite(d)) return null;
  if (d <= 1.2) return { mode: "walk", min: Math.max(1, Math.round(d * 1e3 * 1.4 / 80)) };
  return { mode: "train", min: Math.round((+p.walk_min || 10) + 6 + d * 1.25 / 0.6) };
}
var JP_ADDR = /((?:東京都|北海道|(?:大阪|京都)府|[^\s、。,]{2,3}県)?[^\s、。,]{1,8}?[市区町村郡][^\s、。,]{0,24})/;
function matchStationsLongest(raw) {
  const flat2 = String(raw || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  const words = flat2.split(/[^a-z0-9]+/).filter(Boolean);
  const used = new Array(words.length).fill(false);
  const matched = [];
  for (const n of [3, 2, 1]) {
    for (let i = 0; i <= words.length - n; i++) {
      let overlap = false;
      for (let k = i; k < i + n; k++) if (used[k]) {
        overlap = true;
        break;
      }
      if (overlap) continue;
      const joined = words.slice(i, i + n).join("");
      const st = STATIONS[joined];
      if (st) {
        for (let k = i; k < i + n; k++) used[k] = true;
        if (!matched.includes(st)) matched.push(st);
      }
    }
  }
  return matched;
}
function parseNear(text) {
  const raw = String(text || "").trim();
  const x = extract(raw);
  const budgetMan = (() => {
    const m = String(x.budget || "").match(/([\d,.]+)\s*man/);
    if (m) return +m[1].replace(",", ".");
    const y = String(x.budget || "").match(/(\d+)\.(\d{3})円/);
    return y ? +(+(y[1] + y[2]) / 1e4).toFixed(1) : null;
  })();
  const cands = [];
  const zip = raw.match(/〒?\s*(\d{3})[-－ー]?(\d{4})(?!\d)/);
  if (zip) cands.push({ zip: zip[1] + zip[2] });
  for (const m of raw.matchAll(/([^\s、。,()（）「」]{1,10})駅/g)) cands.push({ station: m[1] });
  const matchedStations = matchStationsLongest(raw);
  for (const st of matchedStations) {
    if (!cands.some((c) => c.station === st)) cands.push({ station: st });
  }
  const ad = raw.match(JP_ADDR);
  if (ad && /[都道府県市区町村]/.test(ad[1])) cands.push({ addr: ad[1] });
  if (!matchedStations.length) {
    for (const w of String(x.area || "").split(/,\s*/).filter(Boolean)) {
      const k = w.toLowerCase().replace(/[^a-z]/g, "");
      const st = STATIONS[k];
      if (st) {
        if (!cands.some((c) => c.station === st)) cands.push({ station: st });
      } else cands.push(/駅$/.test(w) ? { station: w.replace(/駅$/, "") } : { free: w });
    }
  }
  if (!cands.length || raw.length <= 40) cands.push({ free: raw.replace(/駅$/, "") });
  return { cands, budgetMan, people: x.people || null };
}
var KANTO = (lat, lon) => lat > 34.8 && lat < 36.9 && lon > 138.4 && lon < 140.95;
var NODE = typeof window === "undefined";
var getJson = async (u) => {
  const r = await fetch(u, NODE ? { headers: { "User-Agent": "bds-tools-mcp/1.0 (app.baryuu.com)" } } : void 0);
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
};
async function byStation(name) {
  const j = await getJson(`https://express.heartrails.com/api/json?method=getStations&name=${encodeURIComponent(name)}`);
  const list = j.response?.station || [];
  if (!list.length) return null;
  const st = list.find((s) => s.name === name && KANTO(+s.y, +s.x)) || list.find((s) => KANTO(+s.y, +s.x)) || list.find((s) => s.name === name) || list[0];
  return { lat: +st.y, lon: +st.x, label: `${st.name}\u99C5 (${st.prefecture} \xB7 ${st.line})` };
}
async function byGsi(q) {
  const g = await getJson(`https://msearch.gsi.go.jp/address-search/AddressSearch?q=${encodeURIComponent(q)}`);
  if (!Array.isArray(g) || !g.length) return null;
  const hit = g.find((h) => KANTO(h.geometry.coordinates[1], h.geometry.coordinates[0])) || g[0];
  return { lat: hit.geometry.coordinates[1], lon: hit.geometry.coordinates[0], label: hit.properties.title };
}
async function byZip(z) {
  const j = await getJson(`https://zipcloud.ibsnet.co.jp/api/search?zipcode=${z}`);
  const a = j.results?.[0];
  if (!a) return null;
  const r = await byGsi(a.address1 + a.address2 + a.address3);
  return r && { ...r, label: `\u3012${z.slice(0, 3)}-${z.slice(3)} ${a.address1}${a.address2}${a.address3}` };
}
async function byOsm(q) {
  const j = await getJson(`https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=jp&accept-language=ja&q=${encodeURIComponent(q)}`);
  if (!j.length) return null;
  const hit = j.find((h) => KANTO(+h.lat, +h.lon)) || j[0];
  return { lat: +hit.lat, lon: +hit.lon, label: String(hit.display_name || q).split(",").slice(0, 3).join(",") };
}
var FACILITY = /(大学|学校|学院|学園|日本語|専門|高校|中学|病院|会社|ビル|センター|ホテル|工場|キャンパス|校)/;
async function byJaFree(q) {
  const st = !FACILITY.test(q) && await byStation(q);
  if (st) return st;
  if (FACILITY.test(q)) {
    const o = await byOsm(q).catch(() => null);
    if (o) return o;
  }
  const g = await byGsi(q).catch(() => null);
  if (g && (String(g.label).replace(/\s/g, "").includes(q.replace(/\s/g, "")) || /[都道府県市区町村丁目番]/.test(q))) return g;
  return await byOsm(q).catch(() => null) || g;
}
async function geocodeText(text) {
  const { cands, budgetMan, people } = parseNear(text);
  for (const c of cands) {
    try {
      const r = c.zip ? await byZip(c.zip) : c.station ? await byStation(c.station) : c.addr ? await byGsi(c.addr) : /[ぁ-んァ-ン一-龯]/.test(c.free) ? await byJaFree(c.free) : await byOsm(c.free);
      if (r) return { ...r, budgetMan, people };
    } catch {
    }
  }
  throw new Error("Kh\xF4ng t\xECm ra \u0111\u1ECBa \u0111i\u1EC3m. Th\u1EED d\xE1n t\xEAn ga ti\u1EBFng Nh\u1EADt (VD \u6C60\u888B\u99C5), \u0111\u1ECBa ch\u1EC9 (VD \u5DDD\u53E3\u5E02\u6804\u753A), m\xE3 b\u01B0u \u0111i\u1EC7n ho\u1EB7c t\xEAn tr\u01B0\u1EDDng.");
}

// ../tools/cards.js
var CARD_TEMPLATES = [
  { id: "noir", name: "\u0110en v\xE0ng", desc: "\u1EA2nh l\u1EDBn ph\xEDa tr\xEAn, n\u1EC1n than \u0111en, ch\u1EEF v\xE0ng champagne. Sang, n\u1ED5i tr\xEAn b\u1EA3ng tin.", w: 1080, h: 1350 },
  { id: "ivory", name: "Ng\xE0 c\u1ED5 \u0111i\u1EC3n", desc: "N\u1EC1n gi\u1EA5y ng\xE0, khung v\xE0ng m\u1EA3nh, \u1EA3nh v\xF2m. Ki\u1EC3u t\u1EA1p ch\xED nh\xE0 \u0111\u1EB9p.", w: 1080, h: 1350 },
  { id: "plan", name: "S\u01A1 \u0111\u1ED3 n\u1ED5i b\u1EADt", desc: "S\u01A1 \u0111\u1ED3 c\u0103n (\u9593\u53D6\u308A) to b\xEAn ph\u1EA3i, d\u1EA3i t\xEAn khu v\u1EF1c + \u793C\u6577 b\xEAn tr\xE1i, 1\u20134 \u1EA3nh nh\u1ECF. Kh\xE1ch nh\xECn l\xE0 hi\u1EC3u c\u0103n.", w: 1080, h: 1350 },
  { id: "indigo", name: "Ch\xE0m & \u0111\u1ED3ng", desc: "N\u1EC1n xanh ch\xE0m nh\u01B0 baryuu.com, gh\xE9p 1\u20135 \u1EA3nh t\u1EF1 chia \xF4. H\u1EE3p c\u0103n c\xF3 nhi\u1EC1u \u1EA3nh \u0111\u1EB9p.", w: 1080, h: 1350 },
  { id: "minimal", name: "T\u1ED1i gi\u1EA3n tr\u1EAFng", desc: "\u1EA2nh l\u1EDBn vi\u1EC1n tr\u1EAFng, ch\u1EEF \xEDt. H\u1EE3p Instagram.", w: 1080, h: 1350 },
  { id: "story", name: "Story d\u1ECDc 9:16", desc: "1080\xD71920 cho Story / Reels / TikTok \u1EA3nh.", w: 1080, h: 1920 }
];
var cardSize = (id) => CARD_TEMPLATES.find((t) => t.id === id) || CARD_TEMPLATES[0];
var e = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var yenN = (n) => Math.round(+n || 0).toLocaleString("ja-JP");
function logoSvg({ fg = "#f4efe6", accent = "#c9a96e", bg = "none", size = 96 } = {}) {
  return `<svg class="jc-mark" width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="60" r="56" fill="${bg}" stroke="${accent}" stroke-width="2.5"/>
    <circle cx="60" cy="60" r="49" fill="none" stroke="${accent}" stroke-width="0.8" opacity=".6"/>
    <path d="M31 57 L60 33 L89 57" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="60" y="86" text-anchor="middle" font-family="Cambria, Georgia, 'Noto Serif', serif" font-size="29" letter-spacing="1.5" fill="${fg}">JHS</text></svg>`;
}
var LANG = "vi";
var T = (vi, en) => LANG === "en" ? en : vi;
var brand = (fg, accent, bg, size = 84) => `<div class="jc-brand">${logoSvg({ fg, accent, bg, size })}<div><b style="color:${fg}">JAPAN HOME SUPPORT</b><span style="color:${accent}">${T("Thu\xEA nh\xE0 \xB7 Nh\xE0 c\xF3 s\u1EB5n \u0111\u1ED3 \xB7 Mua nh\xE0", "Rentals \xB7 Furnished homes \xB7 Buying")}</span></div></div>`;
var MAX_BULLETS = 6;
function cardFacts(p, lang = "vi") {
  if (lang === "en") return cardFactsEn(p);
  const buy = p.kind === "buy";
  const zero = !!p.zero_initial;
  const st = (p.station || "").replace(/駅$/, "");
  const ic = initialCost(p);
  const rei = zero ? 0 : p.rei ?? 0, shiki = zero ? 0 : p.shiki ?? 0;
  const bullets = [
    ...highlights(p),
    p.walk_min && st ? `C\xE1ch ga ${stationVi(p).split(" (")[0]} ${p.walk_min} ph\xFAt \u0111i b\u1ED9` : "",
    buy ? "" : zero ? "0 l\u1EC5 \xB7 0 c\u1ECDc" : `${rei} th\xE1ng l\u1EC5 \xB7 ${shiki} th\xE1ng c\u1ECDc`,
    p.furnished ? "C\xF3 s\u1EB5n \u0111\u1ED3, x\xE1ch vali v\xE0o \u1EDF" : "",
    p.foreigner_ok ? "Nh\u1EADn ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i" : "",
    p.pet_ok ? "Nu\xF4i th\xFA c\u01B0ng \u0111\u01B0\u1EE3c" : "",
    p.built_year ? `X\xE2y n\u0103m ${p.built_year}` : ""
  ].filter(Boolean).filter((b, i, a) => a.indexOf(b) === i).slice(0, MAX_BULLETS);
  const feeSum = (+p.kanri || 0) + (+p.monthly_extra || 0);
  const def = {
    area: stationRoma(p) || (p.address || "").slice(0, 14) || "TOKYO",
    stjp: st ? `${st}\u99C5${p.walk_min ? ` \u5F92\u6B69${p.walk_min}\u5206` : ""}` : p.address || "",
    layout: p.layout || "",
    size: p.size_m2 ? `${p.size_m2}\u33A1` : "",
    price: buy ? `${Math.round((p.price || 0) / 1e4).toLocaleString("ja-JP")}\u4E07\u5186` : `${yenN(p.rent)}\u5186`,
    priceSub: buy ? "Gi\xE1 b\xE1n" : `/ th\xE1ng${feeSum ? ` + \u7BA1\u7406\u8CBB\u7B49 ${yenN(feeSum)}\u5186` : ""}`,
    rs: buy ? "" : `\u793C${rei}\u3000\u6577${shiki}`,
    ic: buy ? "" : `Ph\xED v\xE0o nh\xE0 (tr\u1EA3 1 l\u1EA7n) \u2248 ${man(ic.total)}`,
    // ghi rõ "1 lần" để khách không tưởng là tiền mỗi tháng
    flag: zero ? "0\u5186 \u0111\u1EA7u v\xE0o" : p.furnished ? "C\xF3 s\u1EB5n \u0111\u1ED3" : p.pet_ok ? "Th\xFA c\u01B0ng OK" : "",
    chip: "T\u01B0 v\u1EA5n ti\u1EBFng Vi\u1EC7t"
  };
  for (let i = 0; i < MAX_BULLETS; i++) def["b" + i] = bullets[i] || "";
  const ov = p.card_text && typeof p.card_text === "object" ? p.card_text : {};
  const val = {};
  for (const k of Object.keys(def)) val[k] = typeof ov[k] === "string" ? ov[k] : def[k];
  return { def, val, buy, legal: `${SHOW_LEGAL ? LEGAL + " \uFF5C " : ""}\u60C5\u5831\u78BA\u8A8D\u65E5 ${fmtDate(p.confirmed_at || today())} \uFF5C Gi\xE1 tham kh\u1EA3o, c\u0103n c\xF3 th\u1EC3 \u0111\xE3 c\xF3 ng\u01B0\u1EDDi \u0111\u1EB7t.` };
}
var yenK = (n) => "\xA5" + yenN(n);
function cardFactsEn(p) {
  const buy = p.kind === "buy", zero = !!p.zero_initial;
  const st = (p.station || "").replace(/駅$/, ""), roma = stationRoma(p);
  const ic = initialCost(p);
  const rei = zero ? 0 : p.rei ?? 0, shiki = zero ? 0 : p.shiki ?? 0;
  const stEn = roma && roma !== st ? roma.charAt(0) + roma.slice(1).toLowerCase() : st;
  const bullets = [
    p.walk_min && st ? `${p.walk_min} min walk to ${stEn} Sta.` : "",
    buy ? "" : rei === 0 && shiki === 0 ? "No deposit \xB7 no key money" : `Key money ${rei} \xB7 deposit ${shiki} month(s)`,
    p.furnished ? "Fully furnished" : "",
    p.foreigner_ok ? "Foreigners welcome" : "",
    p.pet_ok ? "Pets OK" : "",
    p.built_year ? `Built ${p.built_year}` : ""
  ].filter(Boolean).slice(0, MAX_BULLETS);
  const feeSum = (+p.kanri || 0) + (+p.monthly_extra || 0);
  const def = {
    area: stationRoma(p) || (p.address || "").slice(0, 14) || "TOKYO",
    stjp: st ? `${st}\u99C5${p.walk_min ? ` \u5F92\u6B69${p.walk_min}\u5206` : ""}` : p.address || "",
    layout: p.layout || "",
    size: p.size_m2 ? `${p.size_m2}\u33A1` : "",
    price: buy ? `\xA5${Math.round((p.price || 0) / 1e4).toLocaleString("en-US")}\u4E07` : yenK(p.rent),
    priceSub: buy ? "Sale price" : `/ month${feeSum ? ` + fee ${yenK(feeSum)}` : ""}`,
    rs: buy ? "" : `\u793C${rei}\u3000\u6577${shiki}`,
    ic: buy ? "" : `Move-in cost (one-time) \u2248 ${yenK(Math.round(ic.total / 1e3) * 1e3)}`,
    flag: zero ? "\xA50 move-in" : p.furnished ? "Furnished" : p.pet_ok ? "Pets OK" : "",
    chip: "English support"
  };
  for (let i = 0; i < MAX_BULLETS; i++) def["b" + i] = bullets[i] || "";
  const ov = p.card_text && typeof p.card_text._en === "object" && p.card_text._en ? p.card_text._en : {};
  const val = {};
  for (const k of Object.keys(def)) val[k] = typeof ov[k] === "string" ? ov[k] : def[k];
  return { def, val, buy, legal: `${SHOW_LEGAL ? LEGAL + " \uFF5C " : ""}\u60C5\u5831\u78BA\u8A8D\u65E5 ${fmtDate(p.confirmed_at || today())} \uFF5C Prices for reference; the unit may already be taken.` };
}
var img = (url, cls = "") => url ? `<img class="${cls}" src="${e(url)}" alt="" crossorigin="anonymous">` : `<div class="jc-noimg ${cls}"></div>`;
var contact = (qrSvg2, dark) => `<div class="jc-contact">
    ${qrSvg2 ? `<div class="jc-qr${dark ? " dark" : ""}">${qrSvg2}</div>` : ""}
    <div><b>\u260E ${e(AGENT.phone)}</b><span>Messenger: ${e(AGENT.messenger)}</span><span>${e(AGENT.web)} \xB7 ${T("T\u01B0 v\u1EA5n ti\u1EBFng Vi\u1EC7t \xB7 \u65E5\u672C\u8A9E \xB7 English", "English \xB7 \u65E5\u672C\u8A9E \xB7 Ti\u1EBFng Vi\u1EC7t")}</span></div></div>`;
var strip = (list, plan = "") => list.length >= 2 ? `<div class="jc-strip" style="--n:${list.length}">${list.map((u) => `<div${u === plan ? ' class="is-plan"' : ""}>${img(u)}</div>`).join("")}</div>` : "";
function makeT(F) {
  const { val: v, legal } = F;
  const fitArea = (basePx, maxChars) => String(v.area || "").length > maxChars ? `font-size:${Math.max(28, Math.round(basePx * maxChars / String(v.area).length))}px;` : "";
  const x = (tag, key, cls = "", st = "") => `<${tag}${cls ? ` class="${cls}"` : ""}${st ? ` style="${st}"` : ""} data-f="${key}"${v[key] === "" ? " hidden" : ""}>${e(v[key])}</${tag}>`;
  const bl = (mark = "\u25C6", n = MAX_BULLETS) => {
    const items = [];
    for (let i = 0; i < MAX_BULLETS && items.length < n; i++) if (F.def["b" + i] !== "" || v["b" + i] !== "") items.push(i);
    const tight = items.some((i) => String(v["b" + i] || "").length > 26) || items.length > 4;
    return `<ul class="jc-list${tight ? " is-tight" : ""}">${items.map((i) => `<li${v["b" + i] === "" ? " hidden" : ""}><i>${mark}</i>${x("span", "b" + i)}</li>`).join("")}</ul>`;
  };
  const tags = () => {
    const out = [];
    for (let i = 0; i < MAX_BULLETS; i++) if (F.def["b" + i] !== "" || v["b" + i] !== "") out.push(x("span", "b" + i));
    return out.join("");
  };
  const lay = (cls = "jc-lay") => `<p class="${cls}">${x("span", "layout")} ${x("small", "size")}</p>`;
  const foot = (qr, dark) => `<div class="jc-foot">${contact(qr, dark)}<p class="jc-legal">${e(legal)}</p></div>`;
  return {
    noir(ph, plan, qr) {
      const side = plan || ph[1];
      const rest = (plan ? ph.slice(1) : ph.slice(2)).slice(0, 4), has = rest.length >= 2;
      return { c: has ? "has-strip" : "", h: `<div class="jc-hero">${img(ph[0])}<div class="jc-shade"></div>${brand("#f4efe6", "#c9a96e", "rgba(28,26,23,.55)", 76)}
          ${x("b", "flag", "jc-flag")}
          <div class="jc-title">${x("h1", "area")}${x("p", "stjp")}</div></div>
        <div class="jc-body">
          <div class="jc-col">${lay()}${x("p", "price", "jc-price")}${x("p", "priceSub", "jc-sub")}<div>${x("p", "rs", "jc-rs")}</div>${x("p", "ic", "jc-ic")}${bl("\u25C6", has ? 3 : 4)}</div>
          ${side ? `<div class="jc-side${plan ? " is-plan" : ""}">${img(side)}${plan ? `<span>\u9593\u53D6\u308A</span>` : ""}</div>` : ""}
        </div>
        ${has ? strip(rest) : ""}
        ${foot(qr, true)}` };
    },
    ivory(ph, plan, qr) {
      const rest = ph.slice(1, 5), has = rest.length >= 2;
      return { c: has ? "has-strip" : "", h: `<div class="jc-frame"></div>
        <header>${brand("#221f1c", "#b08d57", "#f4efe6", 70)}${x("b", "flag", "jc-flag")}</header>
        <div class="jc-title">${x("h1", "area")}${x("p", "stjp")}<div class="jc-rule"><i></i></div></div>
        <div class="jc-main">
          <div class="jc-arch">${img(ph[0])}</div>
          <div class="jc-col">${x("p", "layout", "jc-lay")}${x("p", "size", "jc-size")}${x("p", "price", "jc-price")}${x("p", "priceSub", "jc-sub")}<div>${x("p", "rs", "jc-rs")}</div>${x("p", "ic", "jc-ic")}
            ${plan ? `<div class="jc-planimg">${img(plan)}</div>` : bl("\u25C7", has ? 4 : 6)}</div>
        </div>
        ${has ? strip(rest) : ""}
        ${plan ? bl("\u25C7", has ? 4 : 6) : ""}
        ${foot(qr, false)}` };
    },
    plan(ph, plan, qr) {
      const gal = (plan ? ph : ph.slice(1)).slice(0, 4);
      return { c: "", h: `<header>${brand("#221f1c", "#b08d57", "#fff", 72)}</header>
        <div class="jc-ribbon">${x("h1", "area", "", fitArea(60, 10))}${lay()}${x("p", "rs", "jc-rs")}${x("p", "stjp", "jc-st")}</div>
        <div class="jc-planbox">${x("b", "flag", "jc-flag")}${plan ? img(plan) : img(ph[0])}${plan ? "" : `<span>B\u1EA5m "L\xE0 s\u01A1 \u0111\u1ED3" tr\xEAn \u1EA3nh \u9593\u53D6\u308A \u0111\u1EC3 hi\u1EC7n \u1EDF \u0111\xE2y</span>`}</div>
        <div class="jc-lower${gal.length ? "" : " solo"}">
          <div>${bl("\u2713", 4)}
            <div class="jc-chips"><b class="jc-price">${x("span", "price")}</b></div>
            ${x("p", "priceSub", "jc-psub")}
            ${x("p", "ic", "jc-ic")}
            ${x("b", "chip", "jc-chip")}
          </div>
          ${gal.length ? `<div class="jc-gal g${gal.length}">${gal.map((u) => `<div>${img(u)}</div>`).join("")}</div>` : ""}
        </div>
        ${foot(qr, false)}` };
    },
    indigo(ph, plan, qr) {
      const tl = [...ph.slice(0, plan ? 4 : 5).map((u) => [u, ""]), ...plan ? [[plan, "is-plan"]] : []];
      const tiles = tl.length ? tl : [["", ""]];
      return { c: "", h: `<div class="jc-mosaic m${tiles.length}">${tiles.map(([u, c]) => `<div class="${c}">${img(u)}</div>`).join("")}${x("b", "flag", "jc-flag")}</div>
        <div class="jc-body">
          <div class="jc-row">${brand("#f4efe6", "#c9a96e", "#161c38", 70)}${x("p", "rs", "jc-rs")}</div>
          <h1>${x("span", "area", "jc-area")}${x("span", "stjp", "jc-stjp")}</h1>
          <div class="jc-row jc-pr">${lay()}<p class="jc-price">${x("span", "price")}${x("small", "priceSub")}</p></div>
          ${x("p", "ic", "jc-ic")}
          <div class="jc-tags">${tags()}</div>
        </div>
        ${foot(qr, true)}` };
    },
    minimal(ph, plan, qr) {
      const thumbs = [...ph.slice(1), plan].filter(Boolean).slice(0, 3), two = ph.length === 2 && !plan, has = !two && thumbs.length >= 2;
      return { c: has ? "has-strip" : "", h: `<div class="jc-photo${two ? " two" : ""}">${two ? ph.map((u) => `<div>${img(u)}</div>`).join("") : img(ph[0])}${x("b", "flag", "jc-flag")}</div>
        ${has ? strip(thumbs, plan) : ""}
        <div class="jc-cap">
          <div>${x("p", "stjp", "jc-kick")}<h1>${x("span", "area")} \xB7 ${x("span", "layout")} ${x("span", "size")}</h1>
            <p class="jc-line">${[0, 1, 2].filter((i) => F.def["b" + i] !== "" || v["b" + i] !== "").map((i) => x("span", "b" + i)).join("")}</p></div>
          <div class="jc-pr">${x("p", "price", "jc-price")}${x("p", "priceSub", "jc-sub")}${x("p", "rs", "jc-rs")}</div>
        </div>
        <div class="jc-foot">${logoSvg({ fg: "#221f1c", accent: "#b08d57", bg: "#fff", size: 64 })}${contact(qr, false)}</div>
        <p class="jc-legal">${e(legal)}</p>` };
    },
    story(ph, plan, qr) {
      const rest = (plan ? ph.slice(1) : ph.slice(2)).slice(0, 3), has = rest.length >= 2;
      return { c: has ? "has-strip" : "", h: `<div class="jc-hero">${img(ph[0])}<div class="jc-shade"></div>${brand("#f4efe6", "#c9a96e", "rgba(28,26,23,.55)", 84)}
          ${x("b", "flag", "jc-flag")}<div class="jc-title">${x("h1", "area")}${x("p", "stjp")}</div></div>
        <div class="jc-body">
          <div class="jc-row">${lay()}<div>${x("p", "price", "jc-price")}${x("p", "priceSub", "jc-sub")}</div></div>
          <p class="jc-rs2">${x("span", "rs")}${x("span", "ic")}</p>
          <div class="jc-row jc-mid">${bl("\u25C6", 5)}${plan || ph[1] ? `<div class="jc-side${plan ? " is-plan" : ""}">${img(plan || ph[1])}</div>` : ""}</div>
          ${has ? strip(rest) : ""}
        </div>
        ${foot(qr, true)}` };
    }
  };
}
function renderCard(p, { template = "ivory", photos = [], plan = "", qrSvg: qrSvg2 = "", lang = "vi" } = {}) {
  const t = CARD_TEMPLATES.some((x) => x.id === template) ? template : "ivory";
  LANG = lang === "en" ? "en" : "vi";
  let out;
  try {
    out = makeT(cardFacts(p, LANG))[t]([...photos], plan, qrSvg2);
  } finally {
    LANG = "vi";
  }
  const { h, c } = out;
  return `<div class="jc jc-${t}${c ? " " + c : ""}" style="width:${cardSize(t).w}px;height:${cardSize(t).h}px">${h}</div>`;
}
var SERIF = `Cambria, Georgia, "Noto Serif", "Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", serif`;
var SANS = `"Segoe UI", "Helvetica Neue", Arial, "Yu Gothic", "Hiragino Sans", "Noto Sans JP", sans-serif`;
var CARD_CSS = `
.jc{position:relative;overflow:hidden;box-sizing:border-box;font-family:${SANS};-webkit-font-smoothing:antialiased;line-height:1.25}
.jc *{box-sizing:border-box;margin:0;padding:0}
.jc img{display:block;width:100%;height:100%;object-fit:cover}
.jc .jc-noimg{width:100%;height:100%;background:repeating-linear-gradient(135deg,rgba(176,141,87,.16) 0 2px,transparent 2px 18px),#d9d1c3}
.jc h1{font-family:${SERIF};font-weight:400;letter-spacing:.06em}
.jc .jc-brand{display:flex;align-items:center;gap:16px}
.jc .jc-brand b{display:block;font-family:${SERIF};font-weight:400;font-size:25px;letter-spacing:.22em}
.jc .jc-brand span{display:block;font-size:17px;letter-spacing:.08em;margin-top:4px}
.jc .jc-flag{position:absolute;font-weight:700;letter-spacing:.04em}
.jc .jc-list{list-style:none;display:grid;gap:12px}
.jc .jc-list li{display:flex;gap:14px;align-items:baseline;font-size:27px}
.jc .jc-list i{font-style:normal;font-size:18px;flex:none}
.jc .jc-contact{display:flex;align-items:center;gap:22px}
.jc .jc-contact b{display:block;font-size:34px;letter-spacing:.04em}
.jc .jc-contact span{display:block;font-size:19px;margin-top:3px;opacity:.85}
.jc .jc-qr{width:118px;height:118px;flex:none;background:#fff;padding:9px;border-radius:10px}
.jc .jc-qr svg{width:100%;height:100%;display:block}
.jc .jc-legal{font-size:12.5px;line-height:1.45;opacity:.7;margin-top:12px}
.jc .jc-mark{flex:none}
.jc [hidden]{display:none!important}
.jc .jc-strip{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:12px}
.jc .jc-strip>div{overflow:hidden;border-radius:10px}
.jc .jc-strip>div.is-plan{background:#fff;padding:8px}.jc .jc-strip>div.is-plan img{object-fit:contain}

/* noir */
.jc-noir{background:#1c1a17;color:#f4efe6;display:grid;grid-template-rows:600px 1fr auto}
.jc-noir .jc-hero{position:relative}
.jc-noir .jc-hero>img,.jc-noir .jc-hero>.jc-noimg{position:absolute;inset:0}
.jc-noir .jc-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(28,26,23,.55) 0,rgba(28,26,23,0) 26%,rgba(28,26,23,0) 52%,#1c1a17 100%)}
.jc-noir .jc-brand,.jc-story .jc-brand{background:rgba(20,18,16,.62);padding:8px 30px 8px 8px;border-radius:999px}
.jc-noir .jc-brand span,.jc-story .jc-brand span{color:#e8d6b0!important}
.jc-noir .jc-brand{position:absolute;left:40px;top:36px}
.jc-noir .jc-flag{right:48px;top:52px;background:#c9a96e;color:#1c1a17;font-size:26px;padding:10px 22px;border-radius:4px}
.jc-noir .jc-title{position:absolute;left:56px;right:56px;bottom:26px}
.jc-noir .jc-title h1{font-size:104px;line-height:1;color:#fff}
.jc-noir .jc-title p{font-size:32px;color:#d8c39a;margin-top:10px;letter-spacing:.06em}
.jc-noir .jc-body{display:grid;grid-template-columns:1fr 360px;gap:40px;padding:20px 56px 8px}
.jc-noir .jc-lay{font-family:${SERIF};font-size:58px;color:#fff}
.jc-noir .jc-lay small{font-size:40px;color:#e8e0d2;margin-left:16px}
.jc-noir .jc-price{font-family:${SERIF};font-size:84px;color:#c9a96e;line-height:1;margin-top:8px}
.jc-noir .jc-sub{font-size:22px;color:#cfc6b6;margin-top:6px}
.jc-noir .jc-rs{display:inline-block;margin-top:14px;font-size:28px;letter-spacing:.08em;border:1.5px solid #c9a96e;color:#e8d6b0;padding:6px 18px;border-radius:999px}
.jc-noir .jc-ic{font-size:29px;color:#e8d6b0;margin-top:10px;font-weight:600}
.jc-noir .jc-list{margin-top:18px;gap:10px}.jc-noir .jc-list li{font-size:27px}.jc-noir .jc-list i{color:#c9a96e}
.jc-noir .jc-side{position:relative;height:360px;border-radius:14px;overflow:hidden;border:1.5px solid #6b5f4e;align-self:start;margin-top:8px}
.jc-noir .jc-side.is-plan{background:#fff;padding:8px}.jc-noir .jc-side.is-plan img{object-fit:contain}
.jc-noir .jc-side span{position:absolute;right:10px;bottom:10px;background:#1c1a17;color:#c9a96e;font-size:18px;padding:3px 10px;border-radius:4px}
.jc-noir .jc-foot{padding:14px 56px 26px;border-top:1px solid #3a342c}
.jc-noir.has-strip{grid-template-rows:520px 1fr auto auto}
.jc-noir.has-strip .jc-side{height:310px}
.jc-noir .jc-body:not(:has(.jc-side)){grid-template-columns:1fr}
.jc-noir .jc-strip{height:150px;padding:0 56px;margin-bottom:14px}
.jc-noir .jc-strip>div{border:1px solid #3a342c}

/* ivory */
.jc-ivory{background:#f4efe6;color:#221f1c;padding:56px 64px 34px;display:flex;flex-direction:column}
.jc-ivory .jc-frame{position:absolute;inset:26px;border:1.5px solid #b08d57;pointer-events:none}
.jc-ivory header{display:flex;justify-content:space-between;align-items:center}
.jc-ivory .jc-flag{position:static;background:#221f1c;color:#e8d6b0;font-size:24px;padding:10px 20px;border-radius:999px}
.jc-ivory .jc-title{text-align:center;margin-top:26px}
.jc-ivory .jc-title h1{font-size:92px;line-height:1}
.jc-ivory .jc-title p{font-size:30px;color:#5c564e;margin-top:10px;letter-spacing:.08em}
.jc-ivory .jc-rule{display:flex;justify-content:center;margin:18px 0 6px}
.jc-ivory .jc-rule i{display:block;width:240px;height:1.5px;background:#b08d57;position:relative}
.jc-ivory .jc-rule i::after{content:"";position:absolute;left:50%;top:50%;width:12px;height:12px;background:#b08d57;transform:translate(-50%,-50%) rotate(45deg)}
.jc-ivory .jc-main{display:grid;grid-template-columns:500px 1fr;gap:44px;margin-top:22px}
.jc-ivory .jc-arch{height:600px;border-radius:250px 250px 14px 14px;overflow:hidden;border:1.5px solid #b08d57;padding:10px;background:#fff}
.jc-ivory .jc-arch img,.jc-ivory .jc-arch .jc-noimg{border-radius:240px 240px 8px 8px}
.jc-ivory .jc-lay{font-family:${SERIF};font-size:96px;line-height:1}
.jc-ivory .jc-size{font-size:38px;color:#3d3832;margin-top:6px;font-weight:600}
.jc-ivory .jc-price{font-family:${SERIF};font-size:72px;color:#8a6a35;margin-top:22px;line-height:1}
.jc-ivory .jc-sub{font-size:21px;color:#5c564e;margin-top:6px}
.jc-ivory .jc-rs{font-size:28px;letter-spacing:.08em;margin-top:14px;border-top:1px solid #d6c7a8;border-bottom:1px solid #d6c7a8;padding:8px 0;display:inline-block}
.jc-ivory .jc-ic{font-size:28px;color:#3d3832;margin-top:10px;font-weight:600}
.jc-ivory .jc-planimg{height:258px;margin-top:16px;background:#fff;border:1px solid #d6c7a8;border-radius:10px;padding:8px}.jc-ivory .jc-planimg img{object-fit:contain}
.jc-ivory .jc-col .jc-list{margin-top:16px}
.jc-ivory>.jc-list{grid-template-columns:1fr 1fr;margin-top:14px;gap:8px 26px;flex:1 1 auto;min-height:0;overflow:hidden;align-content:start}.jc-ivory>.jc-list li{font-size:25px;line-height:1.2}
.jc-ivory>.jc-list.is-tight{gap:6px 22px}.jc-ivory>.jc-list.is-tight li{font-size:21px;line-height:1.18}
.jc-ivory .jc-list i{color:#b08d57}
.jc-ivory .jc-foot{margin-top:auto;padding-top:14px;border-top:1px solid #d6c7a8;flex:0 0 auto}
.jc-ivory.has-strip .jc-title h1{font-size:78px}
.jc-ivory.has-strip .jc-arch{height:440px}
.jc-ivory.has-strip .jc-planimg{height:160px}
.jc-ivory .jc-strip{height:136px;margin-top:14px;flex:0 0 auto}
.jc-ivory .jc-strip>div{border:1px solid #d6c7a8;padding:6px;background:#fff}
.jc-ivory .jc-strip img{border-radius:6px}

/* plan */
.jc-plan{background:#fbf8f3;color:#221f1c;padding:40px 52px 30px;display:grid;grid-template-columns:450px 1fr;grid-template-rows:auto 585px 1fr auto;column-gap:30px}
.jc-plan header{grid-column:1/-1;margin-bottom:12px}
.jc-plan .jc-ribbon{grid-column:1;background:#b08d57;color:#fff;padding:40px 40px;clip-path:polygon(0 0,100% 0,88% 50%,100% 100%,0 100%);margin-left:-52px;padding-left:92px;align-self:center}
.jc-plan .jc-ribbon h1{font-size:60px;line-height:1;letter-spacing:.08em}
.jc-plan .jc-ribbon .jc-lay{font-family:${SERIF};font-size:150px;line-height:1;margin-top:10px}
.jc-plan .jc-ribbon .jc-lay small{display:block;font-size:44px;margin:4px 0 0;font-family:${SANS};font-weight:600;letter-spacing:.02em}
.jc-plan .jc-ribbon .jc-rs{font-size:54px;letter-spacing:.06em;margin-top:8px}
.jc-plan .jc-ribbon .jc-st{font-size:24px;margin-top:10px;opacity:.95}
.jc-plan .jc-planbox{grid-column:2;position:relative;background:#fff;border:1px solid #e3d7bf;border-radius:16px;padding:10px}
.jc-plan .jc-planbox img{object-fit:contain}
.jc-plan .jc-planbox span{position:absolute;inset:auto 0 18px;text-align:center;font-size:20px;color:#8a7a60}
.jc-plan .jc-lower{grid-column:1/-1;display:grid;grid-template-columns:1fr 440px;gap:28px;margin-top:20px}
.jc-plan .jc-list{gap:9px}.jc-plan .jc-list li{align-items:center;font-size:30px;line-height:1.2}.jc-plan .jc-list i{color:#fff;background:#b08d57;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-size:18px}
.jc-plan .jc-chips{display:flex;gap:14px;margin-top:16px;flex-wrap:wrap}
.jc-plan .jc-price,.jc-plan .jc-chip{background:#e8dcc5;color:#221f1c;font-size:46px;font-family:${SERIF};font-weight:400;padding:10px 24px;border-radius:6px}
.jc-plan .jc-price small{font-size:26px;margin-left:6px}
.jc-plan .jc-chip{font-size:24px;font-family:${SANS};font-weight:600;display:inline-block;margin-top:12px;padding:6px 16px}
.jc-plan .jc-psub{font-size:23px;color:#5c564e;margin-top:6px}.jc-plan .jc-ic{font-size:29px;color:#221f1c;font-weight:700;margin-top:12px;padding:8px 14px;border-left:5px solid #b08d57;background:#f3ece0}
.jc-plan .jc-gal{display:grid;gap:12px;height:290px}
.jc-plan .jc-gal>div{border-radius:14px;overflow:hidden;border:5px solid #e8dcc5}
.jc-plan .jc-gal.g2{grid-template-columns:1fr 1fr}
.jc-plan .jc-gal.g3{grid-template-columns:1.3fr 1fr;grid-template-rows:1fr 1fr}.jc-plan .jc-gal.g3>div:first-child{grid-row:1/3}
.jc-plan .jc-gal.g4{grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr}
.jc-plan .jc-lower.solo{grid-template-columns:1fr}
.jc-plan .jc-planbox .jc-flag{position:absolute;top:16px;right:16px;z-index:1;background:#b08d57;color:#fff;font-size:24px;padding:8px 18px;border-radius:6px}
.jc-plan .jc-foot{grid-column:1/-1;margin-top:12px;padding-top:12px;border-top:1px solid #e3d7bf}

/* indigo */
.jc-indigo{background:#161c38;color:#f4efe6;display:grid;grid-template-rows:640px 1fr auto}
.jc-indigo .jc-mosaic{position:relative;display:grid;gap:8px;padding:8px}
.jc-indigo .jc-mosaic.m2{grid-template-columns:1fr 1fr}
.jc-indigo .jc-mosaic.m3{grid-template-columns:2fr 1fr;grid-template-rows:1fr 1fr}.jc-indigo .jc-mosaic.m3>div:first-child{grid-row:1/3}
.jc-indigo .jc-mosaic.m4{grid-template-columns:2fr 1fr;grid-template-rows:repeat(3,1fr)}.jc-indigo .jc-mosaic.m4>div:first-child{grid-row:1/4}
.jc-indigo .jc-mosaic.m5{grid-template-columns:2fr 1fr 1fr;grid-template-rows:1fr 1fr}.jc-indigo .jc-mosaic.m5>div:first-child{grid-row:1/3}
.jc-indigo .jc-mosaic>div{overflow:hidden;border-radius:6px;background:#232a4d}
.jc-indigo .jc-mosaic .is-plan{background:#f4efe6;padding:8px}.jc-indigo .jc-mosaic .is-plan img{object-fit:contain}
.jc-indigo .jc-flag{left:30px;top:30px;background:#c9a96e;color:#161c38;font-size:26px;padding:10px 22px;border-radius:4px}
.jc-indigo .jc-body{padding:28px 56px 6px}
.jc-indigo .jc-row{display:flex;justify-content:space-between;align-items:center;gap:24px}
.jc-indigo .jc-rs{font-size:32px;letter-spacing:.08em;color:#e8d6b0;border:1.5px solid #c9a96e;padding:6px 20px;border-radius:999px}
.jc-indigo h1{font-size:76px;margin-top:22px;color:#fff;line-height:1.05}
.jc-indigo h1 .jc-stjp{display:block;font-family:${SANS};font-size:28px;color:#c9b88f;letter-spacing:.06em;margin-top:8px}
.jc-indigo .jc-pr{margin-top:18px;align-items:baseline}
.jc-indigo .jc-lay{font-family:${SERIF};font-size:56px}.jc-indigo .jc-lay small{font-size:38px;color:#e2ddd2}
.jc-indigo .jc-price{font-family:${SERIF};font-size:80px;color:#c9a96e;line-height:1}.jc-indigo .jc-price small{font-family:${SANS};font-size:21px;color:#c9c3b6}
.jc-indigo .jc-ic{font-size:28px;color:#e8d6b0;margin-top:8px;text-align:right;font-weight:600}
.jc-indigo .jc-tags{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
.jc-indigo .jc-tags span{font-size:25px;border:1px solid #4a537e;background:#1e2547;padding:7px 16px;border-radius:999px}
.jc-indigo .jc-foot{padding:16px 56px 30px;border-top:1px solid #2c3561}

/* minimal */
.jc-minimal{background:#fff;color:#221f1c;padding:44px 44px 30px;display:flex;flex-direction:column}
.jc-minimal .jc-photo{position:relative;height:860px;overflow:hidden}
.jc-minimal .jc-flag{left:24px;top:24px;background:#fff;color:#221f1c;font-size:24px;padding:8px 18px}
.jc-minimal .jc-cap{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:30px;margin-top:30px;align-items:end}
.jc-minimal .jc-price{white-space:nowrap}
.jc-minimal .jc-line{display:flex;flex-wrap:wrap}
.jc-minimal .jc-kick{font-size:24px;letter-spacing:.14em;color:#8a6a35}
.jc-minimal h1{font-size:54px;margin-top:8px;line-height:1.1}
.jc-minimal .jc-line{font-size:26px;color:#3d3832;margin-top:12px}
.jc-minimal .jc-pr{text-align:right}
.jc-minimal .jc-price{font-family:${SERIF};font-size:72px;line-height:1}
.jc-minimal .jc-sub{font-size:19px;color:#5c564e;margin-top:6px}
.jc-minimal .jc-rs{font-size:26px;margin-top:8px;letter-spacing:.08em;color:#8a6a35}
.jc-minimal .jc-foot{display:flex;align-items:center;gap:24px;margin-top:auto;padding-top:20px;border-top:1px solid #e6e0d6}
.jc-minimal .jc-contact b{font-size:28px}.jc-minimal .jc-qr{width:96px;height:96px;padding:0}
.jc-minimal .jc-legal{margin-top:8px}
.jc-minimal.has-strip .jc-photo{height:640px}
.jc-minimal .jc-strip{height:200px;margin-top:12px}
.jc-minimal .jc-photo.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.jc-minimal .jc-photo.two>div{overflow:hidden}
.jc-minimal .jc-line span{white-space:nowrap}.jc-minimal .jc-line span:not([hidden])~span:not([hidden])::before{content:"\u3000\xB7\u3000"}

/* story */
.jc-story{background:#1c1a17;color:#f4efe6;display:grid;grid-template-rows:1060px 1fr auto}
.jc-story .jc-hero{position:relative}
.jc-story .jc-hero>img,.jc-story .jc-hero>.jc-noimg{position:absolute;inset:0}
.jc-story .jc-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(28,26,23,.6) 0,rgba(28,26,23,0) 22%,rgba(28,26,23,0) 58%,#1c1a17 100%)}
.jc-story .jc-brand{position:absolute;left:56px;top:70px}
.jc-story .jc-flag{right:56px;top:84px;background:#c9a96e;color:#1c1a17;font-size:30px;padding:12px 24px;border-radius:4px}
.jc-story .jc-title{position:absolute;left:60px;right:60px;bottom:34px}
.jc-story .jc-title h1{font-size:128px;line-height:1;color:#fff}
.jc-story .jc-title p{font-size:38px;color:#d8c39a;margin-top:12px;letter-spacing:.06em}
.jc-story .jc-body{padding:24px 60px 0}
.jc-story .jc-row{display:flex;justify-content:space-between;align-items:center;gap:30px}
.jc-story .jc-lay{font-family:${SERIF};font-size:96px}.jc-story .jc-lay small{font-size:46px;color:#e8e0d2;margin-left:16px}
.jc-story .jc-price{font-family:${SERIF};font-size:96px;color:#c9a96e;line-height:1;text-align:right}
.jc-story .jc-sub{font-size:24px;color:#cfc6b6;text-align:right;margin-top:6px}
.jc-story .jc-rs2{font-size:32px;color:#e8d6b0;margin-top:20px;letter-spacing:.04em}
.jc-story .jc-rs2 span:not([hidden])~span:not([hidden])::before{content:"\u3000\xB7\u3000"}
.jc-story .jc-strip{height:210px;margin-top:20px}
.jc-story.has-strip{grid-template-rows:860px 1fr auto}
.jc-story .jc-mid{align-items:start}
.jc-story .jc-strip>div{border:1.5px solid #6b5f4e}
.jc-story .jc-mid{margin-top:28px;align-items:stretch}
.jc-story .jc-list{gap:9px}.jc-story .jc-list li{font-size:29px}.jc-story .jc-list i{color:#c9a96e}
.jc-story .jc-side{width:360px;height:360px;flex:none;border-radius:16px;overflow:hidden;border:1.5px solid #6b5f4e}
.jc-story .jc-side.is-plan{background:#fff;padding:8px}.jc-story .jc-side.is-plan img{object-fit:contain}
.jc-story .jc-foot{padding:18px 60px 52px;border-top:1px solid #3a342c}
`;

// ../tools/fbleads.js
var LEAD_KINDS = [
  ["rent", "Thu\xEA nh\xE0"],
  ["buy", "Mua nh\xE0"],
  ["other", "Kh\xE1c"]
];
var LEAD_KIND = {
  ...Object.fromEntries(LEAD_KINDS),
  share: "Share house \xB7 \u1EDF gh\xE9p (kh\xF4ng l\xE0m)",
  stay: "Homestay \xB7 ng\u1EAFn ng\xE0y (kh\xF4ng l\xE0m)",
  ktx: "KTX (kh\xF4ng l\xE0m)"
};
var LEAD_STATUSES = [["new", "M\u1EDBi"], ["messaged", "\u0110\xE3 nh\u1EAFn"], ["replied", "\u0110\xE3 tr\u1EA3 l\u1EDDi"], ["unfit", "Kh\xF4ng h\u1EE3p"], ["converted", "\u0110\xE3 chuy\u1EC3n th\xE0nh kh\xE1ch"]];
var LEAD_STATUS = Object.fromEntries(LEAD_STATUSES);
function guessKind(text) {
  const t = String(text || "").toLowerCase();
  if (/mua nh[aà]|mua (căn|chung c[uư]|đất)|購入|buy (a )?(house|home|apartment)/.test(t)) return "buy";
  if (/thu[eê] nh[aà]|t[iì]m nh[aà]|t[iì]m (phòng|căn)|cần (nhà|phòng|căn)|nhà leo|có sẵn đồ|賃貸|部屋探し|looking for (an? )?(room|apartment|house|place)|rent/.test(t)) return "rent";
  return "other";
}
function normFbUrl(u) {
  const s = String(u || "").trim();
  if (!s) return "";
  try {
    const x = new URL(s.startsWith("http") ? s : "https://" + s);
    if (!/(^|\.)facebook\.com$|(^|\.)fb\.com$/.test(x.hostname)) return s;
    x.hostname = "www.facebook.com";
    x.protocol = "https:";
    const keep = new URLSearchParams();
    for (const k of ["story_fbid", "id", "comment_id", "reply_comment_id", "fbid", "multi_permalinks"]) if (x.searchParams.get(k)) keep.set(k, x.searchParams.get(k));
    x.search = keep.toString();
    x.hash = "";
    return x.toString().replace(/\/+$/, "").replace(/\/(\?|$)/, "$1");
  } catch {
    return s;
  }
}
var fbUid = (u) => (String(u || "").match(/\/user\/(\d{5,})|[?&]id=(\d{5,})|\/people\/[^/]+\/(\d{5,})/) || []).slice(1).find(Boolean) || "";
var LEAD_VIA = { feed: "B\u1EA3ng tin nh\xF3m", notif: "Th\xF4ng b\xE1o nh\xF3m", own: "\u{1F525} Comment b\xE0i c\u1EE7a b\u1EA1n", ext: "Ti\u1EC7n \xEDch t\u1EF1 l\u1ECDc" };
function leadKey(l) {
  const c = normFbUrl(l.comment_url), p = normFbUrl(l.post_url), who = normFbUrl(l.profile_url) || String(l.name || "").trim().toLowerCase();
  if (l.source === "comment" && c) return "c:" + c;
  if (p && l.source !== "comment") return "p:" + p;
  if (c) return "c:" + c;
  return "t:" + who + "|" + String(l.content || "").replace(/\s+/g, " ").trim().slice(0, 80).toLowerCase();
}
function messengerUrl(profileUrl) {
  const s = normFbUrl(profileUrl);
  if (!s) return "";
  try {
    const x = new URL(s);
    const id = x.searchParams.get("id") || (x.pathname.match(/\/(?:groups\/[^/]+\/user|people\/[^/]+)\/(\d{5,})/) || [])[1];
    if (id) return "https://www.facebook.com/messages/t/" + id;
    const name = (x.pathname.match(/^\/([A-Za-z0-9.]{5,})$/) || [])[1];
    if (name && !/^(profile\.php|groups|pages|watch|events|marketplace|story\.php|permalink\.php)$/i.test(name)) return "https://m.me/" + name;
  } catch {
  }
  return "";
}
var AREA_EN = (a) => a;
function openerFor(l) {
  if (l.lang === "en") return openerEn(l);
  const kind = l.kind || guessKind(l.content);
  if (l.via === "own") {
    return [
      "Ch\xE0o b\u1EA1n \u{1F60A} M\xECnh l\xE0 Long, b\xEAn Japan Home Support. C\u1EA3m \u01A1n b\u1EA1n \u0111\xE3 quan t\xE2m b\xE0i m\xECnh \u0111\u0103ng nha.",
      "M\xECnh g\u1EEDi b\u1EA1n chi ti\u1EBFt c\u0103n v\xE0 chi ph\xED v\xE0o nh\xE0 ngay \u0111\xE2y. N\u1EBFu c\u0103n \u0111\xF3 ch\u01B0a h\u1EE3p, m\xECnh l\u1ECDc th\xEAm v\xE0i c\u0103n kh\xE1c cho b\u1EA1n.",
      `B\u1EA1n cho m\xECnh xin ${[!l.area && "khu / ga mu\u1ED1n \u1EDF", !l.budget && "ng\xE2n s\xE1ch m\u1ED7i th\xE1ng", !l.move_in && "ng\xE0y mu\u1ED1n v\xE0o", "\u0111ang visa g\xEC"].filter(Boolean).join(", ")} \u0111\u1EC3 m\xECnh ch\u1ECDn c\u0103n qua th\u1EA9m \u0111\u1ECBnh d\u1EC5 h\u01A1n nh\xE9.`,
      "C\xF3 g\xEC b\u1EA1n c\u1EE9 nh\u1EAFn m\xECnh nh\xE9 \u{1F64F}"
    ].join("\n");
  }
  const where = l.source === "comment" ? `h\u1ECFi t\xECm nh\xE0 trong nh\xF3m${l.group_name ? " " + l.group_name : ""}` : `\u0111\u0103ng t\xECm nh\xE0 trong nh\xF3m${l.group_name ? " " + l.group_name : ""}`;
  const want = [
    { rent: "thu\xEA nh\xE0", buy: "mua nh\xE0", other: "nh\xE0" }[kind] || "thu\xEA nh\xE0",
    l.area && `\u1EDF ${l.area}`,
    l.budget && `t\u1EA7m ${l.budget}`,
    l.people && `${l.people} ng\u01B0\u1EDDi`,
    l.move_in && `v\xE0o kho\u1EA3ng ${l.move_in}`
  ].filter(Boolean).join(", ");
  const offer = {
    rent: "M\xECnh \u0111ang c\xF3 m\u1EA5y c\u0103n nh\u1EADn ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i, c\xF3 c\u0103n 0 y\xEAn \u0111\u1EA7u v\xE0o (kh\xF4ng c\u1ECDc, kh\xF4ng l\u1EC5). M\xECnh l\u1ECDc v\xE0i c\u0103n h\u1EE3p \u0111i\u1EC1u ki\u1EC7n, g\u1EEDi k\xE8m chi ph\xED v\xE0o nh\xE0 t\u1EEBng c\u0103n \u0111\u1EC3 b\u1EA1n so s\xE1nh nha.",
    buy: "M\xECnh c\xF3 h\u1ED7 tr\u1EE3 c\u1EA3 mua nh\xE0: t\xECm c\u0103n, gi\u1EA3i th\xEDch chi ph\xED v\xE0 th\u1EE7 t\u1EE5c vay ng\xE2n h\xE0ng cho ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i.",
    other: "B\u1EA1n cho m\xECnh bi\u1EBFt th\xEAm nhu c\u1EA7u, m\xECnh t\u01B0 v\u1EA5n v\xE0 g\u1EEDi c\u0103n ph\xF9 h\u1EE3p nha."
  }[kind] || "M\xECnh \u0111ang c\xF3 m\u1EA5y c\u0103n nh\u1EADn ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i (nh\xE0 th\u01B0\u1EDDng v\xE0 nh\xE0 Leo c\xF3 s\u1EB5n \u0111\u1ED3). M\xECnh l\u1ECDc v\xE0i c\u0103n h\u1EE3p \u0111i\u1EC1u ki\u1EC7n g\u1EEDi b\u1EA1n tham kh\u1EA3o nha.";
  const ask = [!l.area && "khu / ga mu\u1ED1n \u1EDF", !l.budget && "ng\xE2n s\xE1ch m\u1ED7i th\xE1ng", !l.move_in && "ng\xE0y mu\u1ED1n v\xE0o", !l.people && "s\u1ED1 ng\u01B0\u1EDDi \u1EDF", kind === "buy" ? "\u0111ang visa g\xEC (c\xF3 v\u0129nh tr\xFA ch\u01B0a)" : "\u0111ang visa g\xEC"].filter(Boolean);
  return [
    "Ch\xE0o b\u1EA1n \u{1F60A} M\xECnh l\xE0 Long, b\xEAn Japan Home Support, chuy\xEAn t\u01B0 v\u1EA5n nh\xE0 \u1EDF Nh\u1EADt cho ng\u01B0\u1EDDi Vi\u1EC7t.",
    `M\xECnh th\u1EA5y b\u1EA1n ${where}${want ? " (" + want + ")" : ""}.`,
    offer,
    ask.length ? `B\u1EA1n cho m\xECnh xin th\xEAm ${ask.join(", ")} \u0111\u1EC3 m\xECnh l\u1ECDc c\u0103n qua th\u1EA9m \u0111\u1ECBnh d\u1EC5 h\u01A1n nha.` : "",
    "C\xF3 g\xEC b\u1EA1n c\u1EE9 nh\u1EAFn m\xECnh nh\xE9 \u{1F64F}"
  ].filter(Boolean).join("\n");
}
function openerEn(l) {
  const kind = l.kind || guessKind(l.content);
  const want = [
    { rent: "an apartment to rent", buy: "a home to buy", other: "a place" }[kind] || "an apartment to rent",
    l.area && `in ${AREA_EN(l.area)}`,
    l.budget && `around ${l.budget}`,
    l.move_in && `from ${l.move_in}`
  ].filter(Boolean).join(" ");
  const ask = [!l.area && "preferred area / station", !l.budget && "monthly budget", !l.move_in && "move-in date", !l.people && "number of people", "nationality", "visa type", "how long you plan to stay (I handle leases of 1 year or longer)"].filter(Boolean);
  if (l.via === "own") return ["Hi \u{1F60A} I'm Long from Japan Home Support. Thanks for your interest in my post!", "Here are the details and the full move-in cost. If it's not the right fit, I can send you a few other options.", `Could you tell me your ${ask.join(", ")}?`, "Feel free to message me anytime \u{1F64F}"].join("\n");
  return [
    "Hi \u{1F60A} I'm Long from Japan Home Support. I help foreigners find apartments in Japan.",
    `I saw you're looking for ${want}${l.group_name ? " in " + l.group_name : ""}.`,
    "I have foreigner-friendly apartments (both regular and furnished Leopalace), some with zero deposit and key money. I can send you a few options with the full move-in cost.",
    `Could you tell me your ${ask.join(", ")}?`,
    "Feel free to message me anytime \u{1F64F}"
  ].join("\n");
}
function commentFor(l) {
  return l.lang === "en" ? "Hi, I've sent you a message with some options \u{1F64F} Please check your Message Requests." : "M\xECnh inbox b\u1EA1n m\u1EA5y c\u0103n h\u1EE3p \u0111i\u1EC1u ki\u1EC7n r\u1ED3i nha, b\u1EA1n xem tin nh\u1EAFn ch\u1EDD gi\xFAp m\xECnh \u{1F64F}";
}

// render.mjs
var import_qrcode_generator = __toESM(require_qrcode(), 1);
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
var QR_URL = "https://m.me/japanhomesupport.jp?ref=card";
function findBrowser() {
  const env = process.env.BDS_CHROME;
  const L = process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local");
  const list = [
    env,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    join(L, "Google", "Chrome", "Application", "chrome.exe"),
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ].filter(Boolean);
  return list.find((p) => existsSync(p)) || null;
}
var qrCache = "";
function qrSvg() {
  if (qrCache) return qrCache;
  const q = (0, import_qrcode_generator.default)(0, "M");
  q.addData(QR_URL);
  q.make();
  return qrCache = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}
function cardHtmlPage(p, template, lang = "vi") {
  const ct = p.card_text || {}, all = p.photos || [];
  const planPath = typeof ct._plan === "string" ? ct._plan : p.plan_photo || "";
  const sel2 = Array.isArray(ct._photos) ? ct._photos.filter((x) => all.includes(x)) : all;
  const photos = sel2.filter((x) => x !== planPath).map(photoUrl);
  const body = renderCard(p, { template, photos, plan: planPath ? photoUrl(planPath) : "", qrSvg: qrSvg(), lang });
  return `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#fff}${CARD_CSS}</style></head><body>${body}</body></html>`;
}
function renderCardPng(p, template, outDir, lang = "vi") {
  const browser = findBrowser();
  if (!browser) throw new Error("Kh\xF4ng t\xECm th\u1EA5y Chrome ho\u1EB7c Edge. \u0110\u1EB7t bi\u1EBFn m\xF4i tr\u01B0\u1EDDng BDS_CHROME = \u0111\u01B0\u1EDDng d\u1EABn chrome.exe.");
  const sz = cardSize(template);
  mkdirSync(outDir, { recursive: true });
  const base = `${String(p.title || "can-nha").replace(/[^\p{L}\p{N}-]+/gu, "-").slice(0, 60)}-${sz.id}${lang === "en" ? "-en" : ""}`;
  const html = join(outDir, base + ".html"), png = join(outDir, base + ".png");
  writeFileSync(html, cardHtmlPage(p, sz.id, lang), "utf8");
  const profile = join(tmpdir(), "bds-mcp-chrome");
  const args = [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    `--user-data-dir=${profile}`,
    "--force-device-scale-factor=1",
    `--window-size=${sz.w},${sz.h}`,
    "--virtual-time-budget=10000",
    `--screenshot=${png}`,
    pathToFileURL(html).href
  ];
  return new Promise((resolve2, reject) => {
    execFile(browser, args, { timeout: 6e4, windowsHide: true }, (err) => {
      if (!existsSync(png)) return reject(new Error("Ch\u1EE5p \u1EA3nh th\u1EA5t b\u1EA1i" + (err ? ": " + err.message : "")));
      resolve2({ png, html, width: sz.w, height: sz.h });
    });
  });
}
function cropPlanBuffer(buf, contentType) {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const ext = /png/i.test(contentType) ? ".png" : /webp/i.test(contentType) ? ".webp" : ".jpg";
  const inPath = join(tmpdir(), `bds-plan-in-${stamp}${ext}`);
  const outPath = join(tmpdir(), `bds-plan-out-${stamp}.webp`);
  const py = [
    "import sys",
    "from PIL import Image, ImageOps",
    "im = Image.open(sys.argv[1]).convert('RGB')",
    "gray = ImageOps.invert(im.convert('L')).point(lambda p: 255 if p > 40 else 0)",
    "bbox = gray.getbbox()",
    "if bbox:",
    "    x0, y0, x1, y1 = bbox",
    "    w, h = im.size",
    "    if (x1 - x0) * (y1 - y0) < w * h * 0.96:",
    "        pad = round(max(x1 - x0, y1 - y0) * 0.03) + 4",
    "        im = im.crop((max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad)))",
    "im.save(sys.argv[2], 'WEBP', quality=90)"
  ].join("\n");
  try {
    writeFileSync(inPath, buf);
    execFileSync("python", ["-c", py, inPath, outPath], { timeout: 15e3, windowsHide: true });
    if (existsSync(outPath)) return { buf: readFileSync(outPath), contentType: "image/webp" };
  } catch {
  } finally {
    try {
      unlinkSync(inPath);
    } catch {
    }
    try {
      unlinkSync(outPath);
    } catch {
    }
  }
  return { buf, contentType };
}

// b2b-match.mjs
import { readdirSync, readFileSync as readFileSync2, statSync, existsSync as existsSync2 } from "node:fs";
import { homedir as homedir2 } from "node:os";
import { join as join2, basename } from "node:path";

// ../tools/b2b-score.js
function estimateB2bInitialCost(entry, { petRequired = false } = {}) {
  const p = entry.prop || entry;
  const m = entry.meta || {};
  const r = +p.rent || 0;
  const petExtra = petRequired ? +m.pet_monthly_extra || 0 : 0;
  const monthly = monthlyRent(p) + petExtra;
  const zero = !!p.zero_initial && !m.pet_deposit_months && !m.pet_rei_months;
  const plan0 = !!p.landlord_zero_plan;
  const leo = isLeopalace(p);
  const rate = leo ? 0 : p.broker_fee_rate == null || p.broker_fee_rate === "" ? 1.1 : Math.max(0, +p.broker_fee_rate);
  const shikiBase = zero || plan0 ? 0 : r * (+p.shiki || 0);
  const shikiPet = petRequired && !plan0 ? r * (+m.pet_deposit_months || 0) : 0;
  const reiBase = zero || plan0 ? 0 : r * (+p.rei || 0);
  const reiPet = petRequired && !plan0 ? r * (+m.pet_rei_months || 0) : 0;
  const chukai = r * rate;
  const guarRate = m.guarantor_rate != null ? +m.guarantor_rate : 0.5;
  const guar = plan0 ? 0 : Math.round(monthly * guarRate);
  const ins2 = m.insurance_yen != null ? +m.insurance_yen : 2e4;
  const key = m.key_exchange_yen != null ? +m.key_exchange_yen : 2e4;
  const insKey = plan0 ? 0 : ins2 + key;
  const other = plan0 ? 0 : +m.other_initial_yen || 0;
  const items = [
    ["Ti\u1EC1n c\u1ECDc \u6577\u91D1", shikiBase],
    ["C\u1ECDc th\xFA c\u01B0ng", shikiPet],
    ["Ti\u1EC1n l\u1EC5 \u793C\u91D1", reiBase],
    ["L\u1EC5 th\xFA c\u01B0ng", reiPet],
    ["Ph\xED m\xF4i gi\u1EDBi \u4EF2\u4ECB", chukai],
    ["Ti\u1EC1n nh\xE0 th\xE1ng \u0111\u1EA7u \u524D\u5BB6\u8CC3", plan0 ? 0 : monthly],
    [`B\u1EA3o l\xE3nh \u4FDD\u8A3C (${Math.round(guarRate * 100)}%)`, guar],
    ["B\u1EA3o hi\u1EC3m + thay kho\xE1", insKey],
    ["Ph\xED kh\xE1c (d\u1ECDn/kh\u1EED khu\u1EA9n/h\u1ED7 tr\u1EE3)", other]
  ].filter((x) => x[1] > 0);
  const total = items.reduce((s, x) => s + x[1], 0);
  const rounded_total = Math.round(total / 1e3) * 1e3;
  return { items, monthly_total: monthly, total, rounded_total };
}
function normalizeStation(s) {
  const cleaned = String(s || "").replace(/[「」『』()（）\s]+/g, "").replace(/駅$/, "").trim();
  const roma = cleaned.toLowerCase().replace(/[^a-z0-9]/g, "");
  return STATIONS[roma] || cleaned;
}
var TRANSIT_LINES = {
  saikyo: [["\u5927\u5BAE", 0], ["\u5317\u4E0E\u91CE", 3], ["\u4E0E\u91CE\u672C\u753A", 2], ["\u5357\u4E0E\u91CE", 2], ["\u4E2D\u6D66\u548C", 2], ["\u6B66\u8535\u6D66\u548C", 3], ["\u5317\u6238\u7530", 3], ["\u6238\u7530", 2], ["\u6238\u7530\u516C\u5712", 2], ["\u6D6E\u9593\u821F\u6E21", 3], ["\u5317\u8D64\u7FBD", 2], ["\u8D64\u7FBD", 3], ["\u5341\u6761", 3], ["\u677F\u6A4B", 3], ["\u6C60\u888B", 4], ["\u65B0\u5BBF", 6], ["\u6E0B\u8C37", 6], ["\u6075\u6BD4\u5BFF", 3], ["\u5927\u5D0E", 6]],
  saitama_namboku: [["\u6D66\u548C\u7F8E\u5712", 0], ["\u6771\u5DDD\u53E3", 4], ["\u6238\u585A\u5B89\u884C", 3], ["\u65B0\u4E95\u5BBF", 3], ["\u9CE9\u30F6\u8C37", 2], ["\u5357\u9CE9\u30F6\u8C37", 3], ["\u5DDD\u53E3\u5143\u90F7", 3], ["\u8D64\u7FBD\u5CA9\u6DF5", 4], ["\u5FD7\u8302", 2], ["\u738B\u5B50\u795E\u8C37", 2], ["\u738B\u5B50", 3], ["\u99D2\u8FBC", 5], ["\u6771\u5927\u524D", 4], ["\u5F8C\u697D\u5712", 3], ["\u98EF\u7530\u6A4B", 3], ["\u5E02\u30F6\u8C37", 2], ["\u56DB\u30C4\u8C37", 3], ["\u6E9C\u6C60\u5C71\u738B", 4], ["\u516D\u672C\u6728\u4E00\u4E01\u76EE", 3], ["\u9EBB\u5E03\u5341\u756A", 3], ["\u76EE\u9ED2", 6]],
  keihin: [["\u5927\u5BAE", 0], ["\u4E0E\u91CE", 4], ["\u5317\u6D66\u548C", 2], ["\u6D66\u548C", 3], ["\u5357\u6D66\u548C", 3], ["\u8568", 4], ["\u897F\u5DDD\u53E3", 3], ["\u5DDD\u53E3", 3], ["\u8D64\u7FBD", 4], ["\u6771\u5341\u6761", 3], ["\u738B\u5B50", 2], ["\u7530\u7AEF", 4], ["\u897F\u65E5\u66AE\u91CC", 2], ["\u65E5\u66AE\u91CC", 2], ["\u4E0A\u91CE", 4], ["\u5FA1\u5F92\u753A", 2], ["\u79CB\u8449\u539F", 2], ["\u795E\u7530", 2], ["\u6771\u4EAC", 2], ["\u65B0\u6A4B", 3], ["\u54C1\u5DDD", 7], ["\u5DDD\u5D0E", 10], ["\u6A2A\u6D5C", 10]],
  yamanote: [["\u6C60\u888B", 0], ["\u9AD8\u7530\u99AC\u5834", 4], ["\u65B0\u5927\u4E45\u4FDD", 2], ["\u65B0\u5BBF", 2], ["\u6E0B\u8C37", 7], ["\u6075\u6BD4\u5BFF", 2], ["\u76EE\u9ED2", 3], ["\u54C1\u5DDD", 7], ["\u65B0\u6A4B", 6], ["\u6771\u4EAC", 4], ["\u795E\u7530", 2], ["\u79CB\u8449\u539F", 2], ["\u4E0A\u91CE", 4], ["\u65E5\u66AE\u91CC", 4], ["\u7530\u7AEF", 2], ["\u99D2\u8FBC", 3], ["\u5DE3\u9D28", 2], ["\u5927\u585A", 2], ["\u6C60\u888B", 3]],
  marunouchi: [["\u6C60\u888B", 0], ["\u8317\u8377\u8C37", 4], ["\u5F8C\u697D\u5712", 3], ["\u672C\u90F7\u4E09\u4E01\u76EE", 2], ["\u5FA1\u8336\u30CE\u6C34", 2], ["\u5927\u624B\u753A", 4], ["\u6771\u4EAC", 2], ["\u9280\u5EA7", 3], ["\u8D64\u5742\u898B\u9644", 5], ["\u56DB\u30C4\u8C37", 3], ["\u65B0\u5BBF", 7]],
  chuo: [["\u6771\u4EAC", 0], ["\u795E\u7530", 2], ["\u5FA1\u8336\u30CE\u6C34", 3], ["\u56DB\u30C4\u8C37", 5], ["\u65B0\u5BBF", 5], ["\u4E2D\u91CE", 5], ["\u9AD8\u5186\u5BFA", 3], ["\u837B\u7AAA", 4], ["\u5409\u7965\u5BFA", 4], ["\u4E09\u9DF9", 3], ["\u56FD\u5206\u5BFA", 7], ["\u7ACB\u5DDD", 7], ["\u516B\u738B\u5B50", 10]],
  seibu_ikebukuro: [["\u6C60\u888B", 0], ["\u7DF4\u99AC", 8], ["\u77F3\u795E\u4E95\u516C\u5712", 5], ["\u5927\u6CC9\u5B66\u5712", 3], ["\u3072\u3070\u308A\u30F6\u4E18", 4], ["\u6E05\u702C", 4], ["\u79CB\u6D25", 3], ["\u6240\u6CA2", 4]],
  seibu_shinjuku: [["\u897F\u6B66\u65B0\u5BBF", 0], ["\u9AD8\u7530\u99AC\u5834", 3], ["\u9DFA\u30CE\u5BAE", 7], ["\u7530\u7121", 8], ["\u6771\u6751\u5C71", 6], ["\u6240\u6CA2", 4], ["\u65B0\u6240\u6CA2", 3]],
  tojo: [["\u6C60\u888B", 0], ["\u6210\u5897", 11], ["\u548C\u5149\u5E02", 3], ["\u671D\u971E", 3], ["\u5FD7\u6728", 4], ["\u3075\u3058\u307F\u91CE", 6], ["\u5DDD\u8D8A", 7]],
  kyoto_karasuma: [["\u56FD\u969B\u4F1A\u9928", 0], ["\u677E\u30F6\u5D0E", 3], ["\u5317\u5C71", 2], ["\u5317\u5927\u8DEF", 2], ["\u978D\u99AC\u53E3", 2], ["\u4ECA\u51FA\u5DDD", 2], ["\u4E38\u592A\u753A", 3], ["\u70CF\u4E38\u5FA1\u6C60", 2], ["\u56DB\u6761", 2], ["\u4E94\u6761", 2], ["\u4EAC\u90FD", 2], ["\u4E5D\u6761", 2], ["\u5341\u6761", 2], ["\u7AF9\u7530", 5]],
  kyoto_tozai: [["\u592A\u79E6\u5929\u795E\u5DDD", 0], ["\u897F\u5927\u8DEF\u5FA1\u6C60", 2], ["\u4E8C\u6761", 2], ["\u4E8C\u6761\u57CE\u524D", 2], ["\u70CF\u4E38\u5FA1\u6C60", 2], ["\u4EAC\u90FD\u5E02\u5F79\u6240\u524D", 2], ["\u4E09\u6761\u4EAC\u962A", 2], ["\u6771\u5C71", 2], ["\u8E74\u4E0A", 2], ["\u5C71\u79D1", 6]],
  hankyu_kyoto: [["\u4EAC\u90FD\u6CB3\u539F\u753A", 0], ["\u70CF\u4E38", 2], ["\u5927\u5BAE", 2], ["\u897F\u9662", 2], ["\u897F\u4EAC\u6975", 3], ["\u6842", 3]]
};
var STATION_ALIASES = { "\u70CF\u4E38": "\u56DB\u6761", "\u6CB3\u539F\u753A": "\u4EAC\u90FD\u6CB3\u539F\u753A", "\u897F\u6B66\u65B0\u5BBF": "\u65B0\u5BBF", "\u8D64\u7FBD\u5CA9\u6DF5": "\u8D64\u7FBD\u5CA9\u6DF5" };
var TRANSIT_ADJ = (() => {
  const adj = /* @__PURE__ */ new Map();
  const add = (a, b, w, line) => {
    if (!adj.has(a)) adj.set(a, []);
    adj.get(a).push({ to: b, w, line });
  };
  for (const [line, stops] of Object.entries(TRANSIT_LINES)) {
    for (let i = 1; i < stops.length; i++) {
      const [u] = stops[i - 1], [v, w] = stops[i];
      add(u, v, w, line);
      add(v, u, w, line);
    }
  }
  add("\u8D64\u7FBD", "\u8D64\u7FBD\u5CA9\u6DF5", 8, "walk");
  add("\u8D64\u7FBD\u5CA9\u6DF5", "\u8D64\u7FBD", 8, "walk");
  add("\u70CF\u4E38", "\u56DB\u6761", 1, "walk");
  add("\u56DB\u6761", "\u70CF\u4E38", 1, "walk");
  return adj;
})();
function estimateCommute(fromStation, workStation, walkMin = null) {
  const from = normalizeStation(fromStation);
  const targetRaw = normalizeStation(workStation);
  const to = STATION_ALIASES[targetRaw] && !TRANSIT_ADJ.has(targetRaw) ? STATION_ALIASES[targetRaw] : targetRaw;
  if (!from || !to) return { transit_min: null, commute_min: walkMin ?? null, label: null };
  if (from === to) return { transit_min: 0, commute_min: walkMin ?? 0, label: `T\u1EA1i ga ${to}` };
  if (!TRANSIT_ADJ.has(from) || !TRANSIT_ADJ.has(to)) return { transit_min: null, commute_min: null, label: null };
  const dist = /* @__PURE__ */ new Map([[`${from}|`, 0]]);
  const pq = [{ node: from, line: "", cost: 0 }];
  let best = Infinity;
  while (pq.length) {
    pq.sort((a, b) => a.cost - b.cost);
    const cur = pq.shift();
    if (cur.cost > best) break;
    if (cur.node === to) {
      best = Math.min(best, cur.cost);
      continue;
    }
    for (const e2 of TRANSIT_ADJ.get(cur.node) || []) {
      const xfer = cur.line && cur.line !== e2.line && e2.line !== "walk" && cur.line !== "walk" ? 5 : 0;
      const nc = cur.cost + e2.w + xfer;
      const key = `${e2.to}|${e2.line}`;
      if (nc < (dist.get(key) ?? Infinity)) {
        dist.set(key, nc);
        pq.push({ node: e2.to, line: e2.line, cost: nc });
      }
    }
  }
  if (!Number.isFinite(best)) return { transit_min: null, commute_min: null, label: null };
  const transit_min = Math.round(best);
  const commute_min = walkMin != null ? Math.round(+walkMin + transit_min) : transit_min;
  const label = walkMin != null ? `~${commute_min} ph\xFAt t\u1EDBi ${targetRaw} (b\u1ED9 ${walkMin}p + t\xE0u ${transit_min}p)` : `T\xE0u ~${transit_min} ph\xFAt t\u1EDBi ${targetRaw}`;
  return { transit_min, commute_min, label };
}
function detectFloorplanFlags(entry) {
  const p = entry.prop || entry;
  const m = entry.meta || {};
  const txt = `${p.source_text || ""} ${(m.extras || []).join(" ")} ${p.notes || ""}`;
  const flags = [];
  if (/3点ユニット|３点ユニット|バス・トイレ同室/.test(txt)) flags.push("\u26A0 Nghi 3\u70B9\u30E6\u30CB\u30C3\u30C8 (t\u1EAFm/WC chung)");
  if (/洗濯機置場[^\n]{0,12}(?:外|ベランダ|バルコニー)|室外洗濯機/.test(txt)) flags.push("\u26A0 M\xE1y gi\u1EB7t ngo\xE0i ban c\xF4ng");
  if (/^1F/.test(p.floor || "")) flags.push("T\u1EA7ng 1");
  if (m.fixed_term) flags.push("\u5B9A\u671F\u501F\u5BB6");
  if (/プロパンガス/.test(txt)) flags.push("Gas b\xECnh (\u30D7\u30ED\u30D1\u30F3)");
  return flags;
}
function freshnessPoints(ageStr) {
  const s = String(ageStr || "");
  if (!s) return 2;
  if (/分前|時間前/.test(s)) return 5;
  const d = s.match(/(\d+)\s*日前/);
  if (d) {
    const n = +d[1];
    if (n <= 3) return 5;
    if (n <= 7) return 3;
  }
  return 1;
}
function fixKanri(entry) {
  const m0 = entry.meta || {};
  if (entry.prop && entry.prop.pet_ok === false && m0.detail_error && !m0.dog_only && !/ペット不可|ペット飼育不可|ペット禁止/.test(entry.prop.source_text || "")) {
    entry = { ...entry, prop: { ...entry.prop, pet_ok: null } };
  }
  const p = entry.prop || entry, k = +p.kanri || 0, r = +p.rent || 0;
  if (!(k > 2e5 || r > 0 && k > r)) return entry;
  const guess = k / 1e4;
  const kanri = Number.isInteger(guess) && guess <= 5e4 && (!r || guess < r) ? guess : 0;
  const prop = { ...p, kanri };
  return entry.prop ? { ...entry, prop, meta: { ...entry.meta || {}, kanri_fixed: k } } : { ...prop, kanri_fixed: k };
}
function scoreAndRankBatch(rawBatch, criteria = {}) {
  const items = Array.isArray(rawBatch) ? rawBatch : rawBatch?.items || [];
  const {
    max_rent_total = null,
    min_size_m2 = 0,
    preferred_stations = [],
    work_station = null,
    max_commute_min = null,
    max_walk_min = null,
    pet_cat_required = false,
    pet_required = pet_cat_required,
    occupants = 1,
    ad_only = true,
    exclude_foreigner_ng = true,
    exclude_occupied = false,
    client_lang = "vi",
    top_n = 5
  } = criteria;
  const prefSet = preferred_stations.map(normalizeStation).filter(Boolean);
  const scored = [];
  const excluded = [];
  for (const rawEntry of items) {
    const entry = fixKanri(rawEntry);
    const p = entry.prop || entry;
    const m = entry.meta || {};
    const ic = estimateB2bInitialCost(entry, { petRequired: pet_required || pet_cat_required });
    const adMonths = p.ad_months != null ? +p.ad_months : m.ad_yen && p.rent ? Math.round(+m.ad_yen / +p.rent * 100) / 100 : 0;
    const adYen = m.ad_yen != null ? +m.ad_yen : p.rent ? Math.round(+p.rent * adMonths) : 0;
    const reasons = [];
    if (!(+p.rent > 0)) reasons.push("Kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c gi\xE1 (l\u1ED7i qu\xE9t)");
    if (ad_only && !(adMonths > 0 || adYen > 0)) reasons.push("Kh\xF4ng c\xF3 AD");
    if (exclude_foreigner_ng && p.foreigner_ok === false) reasons.push("\u5916\u56FD\u4EBA\u4E0D\u53EF");
    if (pet_cat_required && m.dog_only) reasons.push("Ch\u1EC9 cho ch\xF3 nh\u1ECF (kh\xF4ng nh\u1EADn m\xE8o)");
    else if (pet_required && p.pet_ok === false) reasons.push("Kh\xF4ng nh\u1EADn th\xFA c\u01B0ng");
    if (occupants >= 2 && m.single_only) reasons.push("\u5358\u8EAB\u8005\u9650\u5B9A (ch\u1EC9 1 ng\u01B0\u1EDDi)");
    if (min_size_m2 > 0 && p.size_m2 != null && +p.size_m2 < min_size_m2) reasons.push(`Nh\u1ECF h\u01A1n ${min_size_m2}\u33A1 (${p.size_m2}\u33A1)`);
    if (max_rent_total && ic.monthly_total > max_rent_total * 1.05) reasons.push(`V\u01B0\u1EE3t tr\u1EA7n >5% (${ic.monthly_total.toLocaleString("en-US")}\u5186)`);
    if (exclude_occupied && m.current_status === "\u5C45\u4F4F\u4E2D") reasons.push("\u0110ang c\xF3 ng\u01B0\u1EDDi \u1EDF (\u5C45\u4F4F\u4E2D)");
    const stNorm = normalizeStation(p.station);
    const stMatch = !prefSet.length || prefSet.some((q) => stNorm === q || stNorm.includes(q));
    const walkOk = max_walk_min == null || p.walk_min == null || +p.walk_min <= max_walk_min;
    const commute = work_station ? estimateCommute(p.station, work_station, p.walk_min ?? null) : { transit_min: null, commute_min: null, label: null };
    const floorplan_flags = detectFloorplanFlags(entry);
    const cleanRow = {
      title: p.title || m.building || "(kh\xF4ng r\xF5 t\xEAn)",
      building: m.building || "",
      room: m.room || "",
      atbb_keyword: m.atbb_keyword || "",
      source_url: p.source_url || "",
      google_maps_url: m.google_maps_url || "",
      plan_url: m.plan_url || (entry.images || []).find((x) => x.plan)?.url || "",
      station: p.station || "",
      walk_min: p.walk_min ?? null,
      transit_min: commute.transit_min,
      commute_min: commute.commute_min,
      commute_label: commute.label,
      address: p.address || "",
      layout: p.layout || "",
      size_m2: p.size_m2 ?? null,
      built_year: p.built_year ?? null,
      floor: p.floor || "",
      rent: +p.rent || 0,
      kanri: +p.kanri || 0,
      monthly_extra: (+p.monthly_extra || 0) + (pet_required ? +m.pet_monthly_extra || 0 : 0),
      monthly_total: ic.monthly_total,
      initial_cost_est: ic.rounded_total,
      initial_items: ic.items,
      ad_months: adMonths,
      ad_yen: adYen,
      ad_allowed: !!p.ad_allowed,
      foreigner_ok: p.foreigner_ok,
      pet_ok: p.pet_ok,
      cat_ok: !!m.cat_ok,
      two_ok: !!m.two_ok,
      current_status: m.current_status || null,
      move_in: m.move_in || null,
      fixed_term: !!m.fixed_term,
      short_penalty: m.short_penalty || null,
      mgmt_company: m.mgmt_company || "",
      mgmt_tel: m.mgmt_tel || "",
      floorplan_flags,
      station_match: !!prefSet.length && stMatch,
      detail_error: m.detail_error || null,
      _images: entry.images || [],
      _raw_prop: p
    };
    if (reasons.length) {
      excluded.push({ ...cleanRow, exclude_reasons: reasons });
      continue;
    }
    let ptsPrice = 20;
    if (max_rent_total) {
      if (ic.monthly_total <= max_rent_total * 0.9) ptsPrice = 25;
      else if (ic.monthly_total <= max_rent_total) ptsPrice = 20;
      else ptsPrice = 8;
    }
    let ptsLoc = stMatch && walkOk ? 25 : stMatch ? 18 : 5;
    if (work_station && commute.commute_min != null) {
      const cap2 = max_commute_min || 45;
      if (commute.commute_min <= cap2) ptsLoc = stMatch ? 25 : 22;
      else if (commute.commute_min <= cap2 + 15) ptsLoc = stMatch ? 18 : 14;
      else ptsLoc = 8;
    }
    const ptsSize = p.size_m2 != null && +p.size_m2 >= min_size_m2 ? 15 : 7;
    const ptsForeigner = p.foreigner_ok === true ? 10 : 6;
    const ptsExtra = Math.min(5, (p.zero_initial ? 2 : 0) + ((p.built_year || 0) >= 1995 ? 2 : 0) + (m.cat_ok ? 1 : 0));
    const ptsFresh = freshnessPoints(m.updated_age);
    scored.push({
      ...cleanRow,
      _baseScore: ptsPrice + ptsLoc + ptsSize + ptsForeigner + ptsExtra + ptsFresh,
      _warnings: [
        m.kanri_fixed != null ? `\u26A0 Ph\xED qu\u1EA3n l\xFD trong batch \u0111\u1ECDc l\u1ED7i (${m.kanri_fixed.toLocaleString("en-US")}\u5186) \u2014 \u0111\xE3 t\u1EF1 s\u1EEDa th\xE0nh ${(+p.kanri || 0).toLocaleString("en-US")}\u5186, ki\u1EC3m tra l\u1EA1i tr\xEAn tin` : null,
        max_rent_total && ic.monthly_total > max_rent_total ? `V\u01B0\u1EE3t tr\u1EA7n ${ic.monthly_total - max_rent_total}\u5186 (+${Math.round((ic.monthly_total / max_rent_total - 1) * 100)}%)` : null,
        m.current_status === "\u5C45\u4F4F\u4E2D" ? "\u0110ang c\xF3 ng\u01B0\u1EDDi \u1EDF (\u5C45\u4F4F\u4E2D \u2014 c\u1EA7n h\u1ECFi ng\xE0y tr\u1ED1ng)" : null,
        (pet_required || pet_cat_required) && p.pet_ok == null ? "Ch\u01B0a r\xF5 c\xF3 nu\xF4i th\xFA c\u01B0ng kh\xF4ng (tin kh\xF4ng ghi / ch\u01B0a \u0111\u1ECDc \u0111\u01B0\u1EE3c trang chi ti\u1EBFt) \u2014 c\u1EA7n g\u1ECDi h\u1ECFi" : pet_cat_required && !m.cat_ok ? "Ch\u1EC9 ghi \u30DA\u30C3\u30C8\u76F8\u8AC7 \u2014 c\u1EA7n g\u1ECDi x\xE1c nh\u1EADn r\xF5 \u732B\u53EF" : null,
        p.foreigner_ok == null ? "\u5916\u56FD\u4EBA ch\u01B0a ghi r\xF5 \u2014 c\u1EA7n g\u1ECDi h\u1ECFi" : null,
        ...floorplan_flags
      ].filter(Boolean)
    });
  }
  const costs = scored.map((x) => x.initial_cost_est);
  const minCost = costs.length ? Math.min(...costs) : 0;
  const maxCost = costs.length ? Math.max(...costs) : 0;
  for (const s of scored) {
    const ptsInit = maxCost > minCost ? Math.round(15 - (s.initial_cost_est - minCost) / (maxCost - minCost) * 13) : 15;
    s.score = Math.min(100, s._baseScore + ptsInit);
    delete s._baseScore;
  }
  const sortFn = (a, b) => {
    const qa = a.score >= 65 ? 0 : 1, qb = b.score >= 65 ? 0 : 1;
    if (qa !== qb) return qa - qb;
    if (Math.abs((b.ad_months || 0) - (a.ad_months || 0)) > 0.01) return (b.ad_months || 0) - (a.ad_months || 0);
    if (Math.abs(a.initial_cost_est - b.initial_cost_est) >= 1e4) return a.initial_cost_est - b.initial_cost_est;
    return b.score - a.score;
  };
  scored.sort(sortFn);
  scored.forEach((s, i) => {
    s.rank = i + 1;
    s.why = whyLine(s, work_station);
  });
  const qualified = scored.filter((x) => x.score >= 65);
  const backup = scored.filter((x) => x.score < 65);
  const top = (qualified.length ? qualified : scored).slice(0, top_n);
  const floorplan_check_queue = top.map((c, i) => ({
    rank: i + 1,
    title: c.title,
    plan_url: c.plan_url,
    floorplan_flags: c.floorplan_flags,
    check_prompt: "Soi \u1EA3nh plan_url: c\u1EEDa \u7384\u95A2 c\xF3 m\u1EDF th\u1EB3ng v\xE0o b\u1EBFp/LDK kh\xF4ng? B/T c\xF3 t\xE1ch r\u1EDDi kh\xF4ng?"
  }));
  const mdRows = top.map((c, i) => {
    const adTxt2 = c.ad_months ? `${Math.round(c.ad_months * 100)}%` : `${c.ad_yen}\u5186`;
    const linkPart = c.atbb_keyword ? `[ATBB](${c.source_url}) (\`${c.atbb_keyword}\`)` : `[Tin](${c.source_url})`;
    const mapPart = c.google_maps_url ? `[B\u1EA3n \u0111\u1ED3](${c.google_maps_url})` : "";
    const gaCol = c.commute_label ? `${c.station} ${c.walk_min ?? "?"}\u5206 (${c.commute_label})` : `${c.station} ${c.walk_min ?? "?"}\u5206`;
    return `| ${i + 1} | ${adTxt2} | ~${c.initial_cost_est.toLocaleString("en-US")}\u5186 | ${c.monthly_total.toLocaleString("en-US")}\u5186 | ${c.score} | ${c.title} | ${gaCol} | ${c.size_m2 ?? "?"}\u33A1 | ${linkPart}${mapPart ? " \xB7 " + mapPart : ""} |`;
  });
  const stripInternal = ({ _images, _raw_prop, ...pub }) => pub;
  const report_markdown = [
    "| # | AD (n\u1ED9i b\u1ED9) | \u0110\u1EA7u v\xE0o | T\u1ED5ng/th\xE1ng | \u0110i\u1EC3m | C\u0103n | Ga / Th\u1EDDi gian \u0111i l\xE0m | \u33A1 | Link & B\u1EA3n \u0111\u1ED3 |",
    "|---:|---|---:|---:|---:|---|---|---:|---|",
    ...mdRows
  ].join("\n");
  const first = top[0];
  const inquiry_ja = first ? inquiryJa(first) : "";
  const clientLines = top.map((c, i) => {
    const fee = c.kanri + c.monthly_extra;
    const costTxt = c.initial_cost_est.toLocaleString("en-US");
    const rentTxt = c.monthly_total.toLocaleString("en-US");
    const commEn = c.commute_min != null ? ` (~${c.commute_min} min door-to-door)` : "";
    const commVi = c.commute_label ? ` \xB7 ${c.commute_label}` : "";
    if (client_lang === "en") {
      return `${i + 1}. ${c.layout || ""} (${c.size_m2 || "?"}\u33A1) \xB7 ${c.station} ${c.walk_min ?? "?"} min walk${commEn}
- Monthly: \xA5${rentTxt}/mo${fee ? ` (incl. \xA5${fee.toLocaleString("en-US")} fee)` : ""}
- Est. move-in cost: ~\xA5${costTxt}${c.google_maps_url ? `
- Map: ${c.google_maps_url}` : ""}`;
    }
    return `${i + 1}. ${c.layout || ""} (${c.size_m2 || "?"}\u33A1) \xB7 ${c.station} \u0111i b\u1ED9 ${c.walk_min ?? "?"} ph\xFAt${commVi}
- H\xE0ng th\xE1ng: ${rentTxt}\u5186${fee ? ` (g\u1ED3m ${fee.toLocaleString("en-US")}\u5186 qu\u1EA3n l\xFD/ph\xED)` : ""}
- \u0110\u1EA7u v\xE0o d\u1EF1 ki\u1EBFn: ~${costTxt}\u5186${c.google_maps_url ? `
- B\u1EA3n \u0111\u1ED3: ${c.google_maps_url}` : ""}`;
  });
  const disclaimer = client_lang === "en" ? "Prices and availability may change; I'll confirm with the management company before we schedule a viewing." : "Gi\xE1 v\xE0 t\xECnh tr\u1EA1ng c\xF3 th\u1EC3 thay \u0111\u1ED5i, m\xECnh s\u1EBD g\u1ECDi x\xE1c nh\u1EADn c\xF2n tr\u1ED1ng tr\u01B0\u1EDBc khi h\u1EB9n \u0111i xem.";
  const client_message = [...clientLines, "", disclaimer].join("\n");
  return {
    summary: {
      total_input: items.length,
      qualified_count: qualified.length,
      backup_count: backup.length,
      excluded_count: excluded.length,
      work_station: work_station || null,
      note: "M\u1EDF c\xE1c \u1EA3nh trong floorplan_check_queue (3-5 c\u0103n Top) \u0111\u1EC3 ki\u1EC3m tra l\u1ED1i v\xE0o \u7384\u95A2 tr\u01B0\u1EDBc khi g\u1EEDi kh\xE1ch."
    },
    top: top.map(stripInternal),
    backup: backup.slice(0, 10).map(stripInternal),
    excluded: excluded.slice(0, 15).map((x) => ({ title: x.title, source_url: x.source_url, exclude_reasons: x.exclude_reasons })),
    excluded_by_reason: countReasons(excluded),
    floorplan_check_queue,
    report_markdown,
    inquiry_ja,
    client_message,
    _scored_all: scored,
    _excluded_all: excluded.map((x) => ({ title: x.title, source_url: x.source_url, exclude_reasons: x.exclude_reasons }))
  };
}
var yen = (n) => n == null ? "?" : Math.round(n).toLocaleString("en-US") + "\u5186";
var manTxt = (n) => n == null ? "?" : `${Math.round(n / 1e3) / 10} man`;
var adTxt = (c) => c.ad_months ? `${Math.round(c.ad_months * 100)}%` : c.ad_yen ? `${c.ad_yen.toLocaleString("en-US")}\u5186` : "?";
function inquiryJa(c) {
  return `\u304A\u4E16\u8A71\u306B\u306A\u3063\u3066\u304A\u308A\u307E\u3059\u3002
\u4E0B\u8A18\u7269\u4EF6\u306E\u7A7A\u5BA4\u78BA\u8A8D\u3068\u5165\u5C45\u6761\u4EF6\u306B\u3064\u3044\u3066\u304A\u4F3A\u3044\u3057\u305F\u304F\u3054\u9023\u7D61\u3044\u305F\u3057\u307E\u3057\u305F\u3002

\u25A0 \u7269\u4EF6\u540D\uFF1A${c.building || c.title}${c.room ? " " + c.room : ""}
1. \u73FE\u5728\u304A\u7533\u3057\u8FBC\u307F\u53EF\u80FD\uFF08\u52DF\u96C6\u4E2D\uFF09\u3067\u3057\u3087\u3046\u304B\u3002
2. \u5916\u56FD\u7C4D\uFF08\u307E\u305F\u306F\u6C38\u4F4F\u6A29\u4FDD\u6301\u8005\uFF09\u306E\u7533\u8FBC\u53EF\u5426\u3002
3. \u6700\u65B0\u306E\u5E83\u544A\u6599\uFF08AD\uFF09\u3068\u521D\u671F\u8CBB\u7528\u30FB\u8AF8\u6761\u4EF6\u3002

\u3088\u308D\u3057\u304F\u304A\u9858\u3044\u3044\u305F\u3057\u307E\u3059\u3002`;
}
function whyLine(c, workStation) {
  return [
    `AD ${adTxt(c)}`,
    `\u0111\u1EA7u v\xE0o ${manTxt(c.initial_cost_est)}`,
    c.station_match ? "\u0111\xFAng ga" : null,
    workStation && c.commute_min != null ? `\u0111i l\xE0m ~${c.commute_min}p` : null,
    c.foreigner_ok == null ? "\u5916\u56FD\u4EBA c\u1EA7n h\u1ECFi" : null
  ].filter(Boolean).join(", ");
}
function countReasons(excluded) {
  const out = {};
  for (const x of excluded) for (const r of x.exclude_reasons || []) {
    const k = r.replace(/\s*\(.*\)$/, "");
    out[k] = (out[k] || 0) + 1;
  }
  return out;
}
function toBrief(res) {
  const row = (c) => ({
    rank: c.rank,
    title: c.title,
    ad: adTxt(c),
    ad_allowed: c.ad_allowed,
    score: c.score,
    monthly_total: c.monthly_total,
    initial_cost_est: c.initial_cost_est,
    station: c.station,
    walk_min: c.walk_min,
    commute_min: c.commute_min,
    layout: c.layout,
    size_m2: c.size_m2,
    foreigner: c.foreigner_ok === true ? "\u53EF" : c.foreigner_ok == null ? "c\u1EA7n h\u1ECFi" : "\u4E0D\u53EF",
    warnings: c._warnings?.length ? c._warnings : void 0,
    why: c.why,
    link: c.source_url,
    atbb_keyword: c.atbb_keyword || void 0,
    map: c.google_maps_url || void 0
  });
  return {
    summary: { total_input: res.summary.total_input, qualified: res.summary.qualified_count, backup: res.summary.backup_count, excluded: res.summary.excluded_count },
    top: res.top.map(row),
    backup: res.backup.map((c) => `#${c.rank} ${c.title} \xB7 ${yen(c.monthly_total)}/th \xB7 \u0111\u1EA7u v\xE0o ~${manTxt(c.initial_cost_est)} \xB7 \u0111i\u1EC3m ${c.score} \xB7 AD ${adTxt(c)}`),
    excluded_by_reason: res.excluded_by_reason,
    floorplan_flags: res.top.filter((c) => c.floorplan_flags?.length).map((c) => `#${c.rank}: ${c.floorplan_flags.join(", ")}`)
  };
}
var CRIT_TXT = (cr) => [
  cr.max_rent_total ? `ng\xE2n s\xE1ch \u2264 ${yen(cr.max_rent_total)} (g\u1ED3m \u7BA1\u7406\u8CBB, cho v\u01B0\u1EE3t 5%)` : null,
  cr.preferred_stations?.length ? `ga \u01B0u ti\xEAn: ${cr.preferred_stations.join("\u30FB")}` : null,
  cr.work_station ? `\u0111i l\xE0m t\u1EDBi ${cr.work_station} \u2264 ${cr.max_commute_min || 45} ph\xFAt` : null,
  cr.max_walk_min ? `\u0111i b\u1ED9 \u2264 ${cr.max_walk_min} ph\xFAt` : null,
  cr.min_size_m2 ? `\u2265 ${cr.min_size_m2}\u33A1` : null,
  cr.occupants >= 2 ? `${cr.occupants} ng\u01B0\u1EDDi` : null,
  cr.pet_cat_required ? "nu\xF4i m\xE8o" : cr.pet_required ? "th\xFA c\u01B0ng" : null,
  cr.ad_only === false ? "g\u1ED3m c\u1EA3 c\u0103n kh\xF4ng AD" : "ch\u1EC9 c\u0103n c\xF3 AD"
].filter(Boolean).join(" \xB7 ");
function buildReport(res, { label = "kh\xE1ch", criteria = {}, batch = {}, batchFile = "", date = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10) } = {}) {
  const top = res.top, siteName = { atbb: "ATBB", itandibb: "ITANDI BB" }[batch.site] || batch.site || "?";
  const L = [];
  L.push(`# T\xECm nh\xE0 cho ${label} \xB7 ${date}`, "", "> \u26A0 File N\u1ED8I B\u1ED8: c\xF3 AD v\xE0 S\u0110T qu\u1EA3n l\xFD. Ch\u1EC9 g\u1EEDi kh\xE1ch m\u1EE5c 8.", "");
  L.push("## 1. T\xF3m t\u1EAFt", "");
  L.push(`- \u0110i\u1EC1u ki\u1EC7n: ${CRIT_TXT(criteria) || "(ch\u01B0a ghi)"}`);
  L.push(`- Ngu\u1ED3n: ${siteName} \xB7 qu\xE9t ${batch.scanned_at ? batch.scanned_at.slice(0, 16).replace("T", " ") : "?"} (${batch.scan_mode === "detail" ? "\u0111\u1EE7 chi ti\u1EBFt" : "nhanh theo th\u1EBB"}) \xB7 ${batch.total_cards_on_page ?? "?"} th\u1EBB tr\xEAn trang \u2192 ${res.summary.total_input} c\u0103n \u0111\u01B0a v\xE0o ch\u1EA5m \xB7 file \`${batchFile.split(/[\\/]/).pop()}\``);
  L.push(`- K\u1EBFt qu\u1EA3: ${res.summary.qualified_count} c\u0103n \u0111\u1EA1t (\u226565 \u0111i\u1EC3m) \xB7 ${res.summary.backup_count} d\u1EF1 ph\xF2ng \xB7 ${res.summary.excluded_count} b\u1ECB lo\u1EA1i`);
  if (top.length) L.push(`- N\xEAn g\u1ECDi \u7BA1\u7406\u4F1A\u793E tr\u01B0\u1EDBc: ${top.slice(0, 3).map((c) => `#${c.rank} ${c.title}`).join(" \xB7 ")}`);
  L.push("", "## 2. Link danh s\xE1ch \u0111\xE3 l\u1ECDc", "", "| Trang | Link | Ghi ch\xFA |", "|---|---|---|");
  L.push(`| ${siteName} | ${batch.page_url ? `[M\u1EDF danh s\xE1ch](${batch.page_url})` : "?"} | ${batch.site === "atbb" ? "ATBB kh\xF4ng gi\u1EEF b\u1ED9 l\u1ECDc trong link: m\u1EDF r\u1ED3i ch\u1ECDn l\u1EA1i b\u1ED9 l\u1ECDc" : "Link gi\u1EEF b\u1ED9 l\u1ECDc"}${batch.filters_ui?.ad_only ? " \xB7 \u0111\xE3 l\u1ECDc ch\u1EC9 c\u0103n c\xF3 AD" : ""} |`);
  L.push("", "## 3. Top \u01B0u ti\xEAn (AD \u2192 \u0111\u1EA7u v\xE0o \u2192 ph\xF9 h\u1EE3p)", "");
  L.push("| # | AD | \u0110\u1EA7u v\xE0o | T\u1ED5ng/th\xE1ng | \u0110i\u1EC3m | C\u0103n | Ga / \u0111i l\xE0m | \u33A1 | \u5916\u56FD\u4EBA | V\xEC sao | Link |", "|---:|---|---:|---:|---:|---|---|---:|---|---|---|");
  for (const c of top) {
    const ga = `${c.station || "?"} ${c.walk_min ?? "?"}\u5206${c.commute_min != null ? ` \xB7 ~${c.commute_min}p` : ""}`;
    const link = [c.source_url ? `[Tin](${c.source_url})` : "", c.google_maps_url ? `[B\u1EA3n \u0111\u1ED3](${c.google_maps_url})` : "", c.atbb_keyword ? `\`${c.atbb_keyword}\`` : ""].filter(Boolean).join(" \xB7 ");
    L.push(`| ${c.rank} | ${adTxt(c)} | ~${manTxt(c.initial_cost_est)} | ${yen(c.monthly_total)} | ${c.score} | ${c.title} | ${ga} | ${c.size_m2 ?? "?"} | ${c.foreigner_ok === true ? "\u53EF" : c.foreigner_ok == null ? "c\u1EA7n h\u1ECFi" : "\u4E0D\u53EF"} | ${c.why} | ${link} |`);
  }
  L.push("", "## 4. Chi ph\xED \u0111\u1EA7u v\xE0o t\u1EEBng c\u0103n", "");
  for (const c of top) {
    L.push(`**#${c.rank} ${c.title}** \u2014 t\u1ED5ng \u2248 ${yen(c.initial_cost_est)} (${manTxt(c.initial_cost_est)})`);
    for (const [k, v] of c.initial_items || []) L.push(`- ${k}: ${yen(v)}`);
    if (c._warnings?.length) L.push(`- \u26A0 ${c._warnings.join(" \xB7 ")}`);
    if (c.mgmt_company) L.push(`- Qu\u1EA3n l\xFD (n\u1ED9i b\u1ED9): ${c.mgmt_company}${c.mgmt_tel ? " " + c.mgmt_tel : ""}`);
    L.push("");
  }
  L.push("## 5. Ki\u1EC3m tra s\u01A1 \u0111\u1ED3 (khi kh\xE1ch quan t\xE2m l\u1ED1i v\xE0o / 3\u70B9\u30E6\u30CB\u30C3\u30C8)", "");
  for (const q of res.floorplan_check_queue) L.push(`- #${top[q.rank - 1]?.rank ?? q.rank} ${q.title}: ${q.plan_url ? `[s\u01A1 \u0111\u1ED3](${q.plan_url})` : "ch\u01B0a c\xF3 \u1EA3nh"}${q.floorplan_flags?.length ? " \xB7 " + q.floorplan_flags.join(", ") : ""}`);
  L.push("", "## 6. D\u1EF1 ph\xF2ng / \u0110\xE3 lo\u1EA1i", "");
  if (res.backup.length) {
    L.push("D\u1EF1 ph\xF2ng (< 65 \u0111i\u1EC3m):");
    for (const c of res.backup) L.push(`- #${c.rank} ${c.title} \xB7 ${yen(c.monthly_total)}/th \xB7 \u0111\u1EA7u v\xE0o ~${manTxt(c.initial_cost_est)} \xB7 \u0111i\u1EC3m ${c.score} \xB7 AD ${adTxt(c)}${c.source_url ? ` \xB7 [Tin](${c.source_url})` : ""}`);
    L.push("");
  }
  const exAll = res._excluded_all || res.excluded;
  if (exAll.length) {
    L.push(`\u0110\xE3 lo\u1EA1i ${exAll.length} c\u0103n: ${Object.entries(res.excluded_by_reason || {}).map(([k, n]) => `${k} ${n}`).join(" \xB7 ")}`);
    for (const x of exAll.slice(0, 30)) L.push(`- ${x.title} \u2014 ${x.exclude_reasons.join(", ")}${x.source_url ? ` \xB7 [Tin](${x.source_url})` : ""}`);
  }
  L.push("", "## 7. Vi\u1EC7c Long c\u1EA7n l\xE0m", "");
  L.push("- G\u1ECDi \u7BA1\u7406\u4F1A\u793E x\xE1c nh\u1EADn c\xF2n tr\u1ED1ng c\xE1c c\u0103n Top tr\u01B0\u1EDBc khi g\u1EEDi kh\xE1ch (tr\xE1nh \u304A\u3068\u308A\u5E83\u544A).");
  if (top.some((c) => c.foreigner_ok == null)) L.push(`- H\u1ECFi \u5916\u56FD\u4EBA\u53EF? cho: ${top.filter((c) => c.foreigner_ok == null).map((c) => "#" + c.rank).join(", ")}.`);
  if (top.some((c) => !c.ad_allowed)) L.push(`- Ch\u01B0a c\xF3 \u5E83\u544A\u8EE2\u8F09\u53EF (kh\xF4ng \u0111\u0103ng c\xF4ng khai): ${top.filter((c) => !c.ad_allowed).map((c) => "#" + c.rank).join(", ")}.`);
  for (const c of top.slice(0, 3)) L.push("", `Tin h\u1ECFi \u7BA1\u7406\u4F1A\u793E (#${c.rank}):`, "", "```", inquiryJa(c), "```");
  L.push("", "## 8. B\u1EA3n g\u1EEDi kh\xE1ch (kh\xF4ng c\xF3 AD)", "", res.client_message, "");
  return L.join("\n");
}

// b2b-match.mjs
var defaultScanDirs = () => {
  const dl = join2(homedir2(), "Downloads");
  const dirs = [join2(dl, "bds-scans"), dl];
  try {
    for (const d of readdirSync(dl, { withFileTypes: true })) {
      if (d.isDirectory() && existsSync2(join2(dl, d.name, "bds-scans"))) dirs.push(join2(dl, d.name, "bds-scans"));
    }
  } catch {
  }
  for (const d of String(process.env.BDS_SCAN_DIRS || "").split(";").map((s) => s.trim()).filter(Boolean)) dirs.push(d);
  return [...new Set(dirs)];
};
function listBatchFiles(dirs = defaultScanDirs(), limit = 15) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const dir of dirs) {
    if (!dir || !existsSync2(dir)) continue;
    let names = [];
    try {
      names = readdirSync(dir);
    } catch {
      continue;
    }
    for (const name of names) {
      if (!/^bds-batch-.*\.json$/i.test(name)) continue;
      const full = join2(dir, name);
      if (seen.has(full)) continue;
      seen.add(full);
      try {
        const st = statSync(full);
        const raw = JSON.parse(readFileSync2(full, "utf8"));
        out.push({
          file: full,
          name: basename(full),
          site: raw.site || "unknown",
          scanned_at: raw.scanned_at || st.mtime.toISOString(),
          scan_mode: raw.scan_mode || "unknown",
          total_cards_on_page: raw.total_cards_on_page ?? raw.items?.length ?? 0,
          count: raw.count ?? raw.items?.length ?? 0,
          ad_count: (raw.items || []).filter((it) => (+it?.prop?.ad_months || 0) > 0 || (+it?.meta?.ad_yen || 0) > 0).length,
          page_url: raw.page_url || "",
          mtimeMs: st.mtimeMs
        });
      } catch {
      }
    }
  }
  return out.sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, limit).map(({ mtimeMs, ...rest }) => rest);
}
function loadBatch(batchFile, dirs = defaultScanDirs()) {
  if (batchFile) {
    if (!existsSync2(batchFile)) throw new Error(`Kh\xF4ng th\u1EA5y file batch: ${batchFile}`);
    return { file: batchFile, data: JSON.parse(readFileSync2(batchFile, "utf8")) };
  }
  const list = listBatchFiles(dirs, 1);
  if (!list.length) {
    throw new Error("Ch\u01B0a th\u1EA5y file bds-batch-*.json n\xE0o trong Downloads/bds-scans. H\xE3y m\u1EDF ATBB ho\u1EB7c ITANDI BB tr\xEAn Chrome r\u1ED3i b\u1EA5m n\xFAt '\u26A1 Qu\xE9t danh s\xE1ch'.");
  }
  return { file: list[0].file, data: JSON.parse(readFileSync2(list[0].file, "utf8")) };
}

// server.mjs
var CONFIG_DIR = join3(homedir3(), ".bds-tools");
var cfg = (() => {
  try {
    return JSON.parse(readFileSync3(join3(CONFIG_DIR, "config.json"), "utf8"));
  } catch {
    return {};
  }
})();
var API_KEY = process.env.BDS_API_KEY || cfg.api_key || "";
var API_URL = process.env.BDS_API_URL || cfg.api_url || `${SUPABASE_URL}/functions/v1/ai-api`;
var OUT_DIR = process.env.BDS_OUT_DIR || cfg.out_dir || join3(homedir3(), "Pictures", "BDS-anh-the");
var REPORT_DIR = process.env.BDS_REPORT_DIR || cfg.report_dir || (() => {
  let d = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 5; i++) {
    if (existsSync3(join3(d, "ket-qua-tim-nha"))) return join3(d, "ket-qua-tim-nha");
    d = dirname(d);
  }
  return join3(homedir3(), "Documents", "ket-qua-tim-nha");
})();
async function api(body) {
  if (!API_KEY) throw new Error(`Ch\u01B0a c\xF3 kho\xE1 AI. T\u1EA1o kho\xE1 trong app.baryuu.com \u2192 K\u1EBFt n\u1ED1i AI, r\u1ED3i ch\u1EA1y: node install.mjs (ho\u1EB7c \u0111\u1EB7t bi\u1EBFn BDS_API_KEY).`);
  const r = await fetch(API_URL, { method: "POST", headers: { Authorization: `Bearer ${API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
  if (!r.ok || !j.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}
var sel = async (table, { filters = [], order, limit = 500, select = "*" } = {}) => (await api({ op: "select", table, filters, order, limit, select })).rows;
var one = async (table, id) => {
  const rows = await sel(table, { filters: [{ col: "id", op: "eq", value: id }], limit: 1 });
  if (!rows.length) throw new Error(`Kh\xF4ng t\xECm th\u1EA5y ${table} id=${id}`);
  return rows[0];
};
var ins = async (table, values) => (await api({ op: "insert", table, values })).rows;
var upd = async (table, id, values) => (await api({ op: "update", table, values, filters: [{ col: "id", op: "eq", value: id }] })).rows[0];
var del = async (table, id) => (await api({ op: "delete", table, filters: [{ col: "id", op: "eq", value: id }] })).deleted;
var slim = (v) => {
  if (Array.isArray(v)) return v.map(slim);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null && x !== void 0 && x !== "" && !(Array.isArray(x) && !x.length)).map(([k, x]) => [k, slim(x)]));
  return v;
};
var ok = (data, note) => ({ content: [{ type: "text", text: (note ? note + "\n" : "") + (typeof data === "string" ? data : JSON.stringify(slim(data))) }] });
var clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== void 0));
var LONG_FIELDS = { properties: ["source_text", "card_text", "thumbs"] };
var dropLong = (table, row) => {
  if (!row || typeof row !== "object") return row;
  const { user_id, ...r } = row;
  for (const k of LONG_FIELDS[table] || []) delete r[k];
  if (table === "properties" && Array.isArray(r.photos)) {
    r.photos_count = r.photos.length;
    delete r.photos;
  }
  if (table === "fb_leads" && typeof r.content === "string" && r.content.length > 300) r.content = r.content.slice(0, 300) + "\u2026";
  return r;
};
var pickFields = (o, fields) => fields?.length ? Object.fromEntries(fields.filter((k) => k in o).map((k) => [k, o[k]])) : o;
var STAGES = { new: "M\u1EDBi", proposed: "\u0110\xE3 g\u1EEDi nh\xE0", viewing: "\u0110i xem (\u5185\u898B)", applied: "N\u1ED9p h\u1ED3 s\u01A1 (\u7533\u8FBC)", screening: "Th\u1EA9m \u0111\u1ECBnh (\u5BE9\u67FB)", contract: "K\xFD h\u1EE3p \u0111\u1ED3ng", moved_in: "\u0110\xE3 nh\u1EADn nh\xE0", lost: "D\u1EEBng" };
var ACTIVE = ["new", "proposed", "viewing", "applied", "screening", "contract"];
var propSummary = (p) => ({
  id: p.id,
  title: p.title,
  kind: p.kind,
  available: p.available,
  station: p.station,
  station_roma: p.station_roma,
  walk_min: p.walk_min,
  layout: p.layout,
  size_m2: p.size_m2,
  rent: p.rent,
  kanri: p.kanri,
  monthly_extra: p.monthly_extra,
  price: p.price,
  zero_initial: p.zero_initial,
  landlord_zero_plan: p.landlord_zero_plan,
  broker_fee_rate: p.broker_fee_rate,
  furnished: p.furnished,
  foreigner_ok: p.foreigner_ok,
  ad_allowed: p.ad_allowed,
  web_published: p.web_published,
  confirmed_at: p.confirmed_at,
  stale: isStale(p),
  days_since_confirmed: ageDays(p) >= 999 ? null : ageDays(p),
  expired: isExpired(p) || void 0,
  photos: (p.photos || []).length,
  has_plan: !!p.plan_photo,
  initial_cost_est: p.kind === "buy" ? null : Math.round(initialCost(p).total),
  ad_months: p.ad_months,
  deal: dealScore(p).tier || void 0,
  deal_score: dealScore(p).score,
  can_post: canPost(p)
});
var server = new McpServer({ name: "bds-tools", version: "1.0.0" }, {
  instructions: `BDS Tools c\u1EE7a Nguy\u1EC5n Th\xE0nh Long (Japan Home Support, m\xF4i gi\u1EDBi nh\xE0 \u1EDF Tokyo cho ng\u01B0\u1EDDi Vi\u1EC7t v\xE0 ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i).
D\u1EEF li\u1EC7u: properties (c\u0103n nh\xE0), clients (kh\xE1ch), channels (nh\xF3m Facebook/Zalo \u0111\u1EC3 \u0111\u0103ng), post_log (nh\u1EADt k\xFD \u0111\xE3 \u0111\u0103ng), templates (m\u1EABu tin), proposals (trang \u0111\u1EC1 xu\u1EA5t nh\xE0 cho kh\xE1ch), fb_leads (ng\u01B0\u1EDDi \u0111ang t\xECm nh\xE0 tr\xEAn Facebook, Long t\u1EF1 nh\u1EAFn).
Quy t\u1EAFc ngh\u1EC1 (b\u1EAFt bu\u1ED9c):
- Kh\xF4ng \u0111\u0103ng c\u0103n \u0111\xE3 c\xF3 ng\u01B0\u1EDDi thu\xEA hay qu\xE1 7 ng\xE0y ch\u01B0a x\xE1c nh\u1EADn (\u304A\u3068\u308A\u5E83\u544A). Ki\u1EC3m tra "stale" tr\u01B0\u1EDBc khi t\u1EA1o b\xE0i; n\u1EBFu stale, nh\u1EAFc Long g\u1ECDi \u7BA1\u7406\u4F1A\u793E r\u1ED3i d\xF9ng set_property_status.
- Kh\xF4ng d\xF9ng ch\u1EEF "gi\xE1 r\u1EBB", "\u683C\u5B89", "\u6700\u9AD8", "ch\u1EAFc ch\u1EAFn qua th\u1EA9m \u0111\u1ECBnh".
- Kh\xF4ng \u0111\u0103ng qu\xE1 ${DAILY_GROUP_LIMIT} nh\xF3m Facebook/ng\xE0y. Nh\xF3m FB ph\u1EA3i \u0111\u0103ng tay: d\xF9ng post_texts \u0111\u1EC3 l\u1EA5y b\xE0i + link nh\xF3m, r\u1ED3i mark_posted sau khi Long \u0111\u0103ng.
- Th\xF4ng tin c\xE1 nh\xE2n c\u1EE7a kh\xE1ch (t\xEAn, li\xEAn h\u1EC7, visa) ch\u1EC9 d\xF9ng trong tool, kh\xF4ng \u0111\u01B0a ra d\u1ECBch v\u1EE5 b\xEAn ngo\xE0i.
- H\u1ECFi l\u1EA1i Long tr\u01B0\u1EDBc khi xo\xE1 d\u1EEF li\u1EC7u.
- T\xECm kh\xE1ch Facebook: ch\u1EC9 \u0111\u1ECDc v\xE0 l\u01B0u v\xE0o fb_leads. KH\xD4NG t\u1EF1 nh\u1EAFn tin, KH\xD4NG k\u1EBFt b\u1EA1n, KH\xD4NG comment thay Long.`
});
server.registerTool("overview", {
  title: "T\u1ED5ng quan h\xF4m nay",
  description: "Vi\u1EC7c c\u1EA7n l\xE0m h\xF4m nay: kh\xE1ch c\u1EA7n li\xEAn h\u1EC7, kh\xE1ch m\u1EDBi, visa s\u1EAFp h\u1EBFt, h\u1EE3p \u0111\u1ED3ng s\u1EAFp \u66F4\u65B0, c\u0103n c\u1EA7n x\xE1c nh\u1EADn l\u1EA1i, s\u1ED1 nh\xF3m \u0111\xE3 \u0111\u0103ng h\xF4m nay v\xE0 c\xE1c nh\xF3m n\xEAn \u0111\u0103ng ti\u1EBFp.",
  inputSchema: {},
  annotations: { readOnlyHint: true }
}, async () => {
  const t = today();
  const countAvail = api({ op: "select", table: "properties", select: "id", filters: [{ col: "available", op: "eq", value: true }], limit: 1 }).then((r) => r.count);
  const fetchConfirmedAll = async () => {
    const out = [];
    let last = "00000000-0000-0000-0000-000000000000";
    for (let i = 0; i < 20; i++) {
      const page = await sel("properties", { select: "id,title,kind,available,station,walk_min,address,layout,size_m2,rent,kanri,monthly_extra,shiki,rei,price,zero_initial,landlord_zero_plan,broker_fee_rate,furnished,foreigner_ok,ad_allowed,web_published,confirmed_at,checked_at,photos,plan_photo,notes,source_url,ad_months,check_note,created_at,updated_at", filters: [{ col: "available", op: "eq", value: true }, { col: "confirmed_at", op: "gte", value: "2000-01-01" }, { col: "id", op: "gt", value: last }], order: { col: "id", asc: true }, limit: 1e3 });
      out.push(...page);
      if (page.length < 1e3) break;
      last = page[page.length - 1].id;
    }
    return out;
  };
  const [clients, props, channels, logs, availCount] = await Promise.all([sel("clients"), fetchConfirmedAll(), sel("channels"), sel("post_log", { filters: [{ col: "created_at", op: "gte", value: t + "T00:00:00+09:00" }] }), countAvail]);
  const active = clients.filter((c) => ACTIVE.includes(c.stage));
  const postedIds = new Set(logs.filter((l) => l.channel_id).map((l) => l.channel_id));
  const brief = (c) => ({ id: c.id, name: c.name, stage: STAGES[c.stage], need: c.need, area: c.area, budget: c.budget, next_action: c.next_action, next_action_at: c.next_action_at, src: c.src ? SRC_NAME[c.src] || c.src : void 0 });
  return ok({
    date: t,
    pipeline: Object.fromEntries(Object.keys(STAGES).map((k) => [STAGES[k], clients.filter((c) => c.stage === k).length])),
    contact_today: active.filter((c) => c.next_action_at && c.next_action_at <= t).map(brief),
    new_clients: clients.filter((c) => c.stage === "new").map(brief),
    visa_expiring_60d: clients.filter((c) => c.visa_expiry && daysUntil(c.visa_expiry) <= 60 && c.stage !== "lost").map((c) => ({ ...brief(c), visa_expiry: c.visa_expiry })),
    renewal_90d: clients.filter((c) => c.contract_end && daysUntil(c.contract_end) >= -7 && daysUntil(c.contract_end) <= 90).map((c) => ({ ...brief(c), contract_end: c.contract_end })),
    // 16/12: chỉ nhắc căn đang chạy (đã xác nhận tay / có ảnh / lên web); căn quét hàng loạt về kho không nhắc
    stale_properties: props.filter((p) => isStale(p) && isRunning(p)).slice(0, 30).map(propSummary),
    available_properties: availCount,
    confirmed_running_properties: props.filter((p) => !isExpired(p)).length,
    groups_posted_today: postedIds.size,
    daily_group_limit: DAILY_GROUP_LIMIT,
    next_groups: rankChannels(channels).filter((c) => !postedIds.has(c.id) && c.url).slice(0, 10).map((c) => ({ id: c.id, name: c.name, url: c.url, score: chScore(c) }))
  });
});
var PROP_FIELDS = {
  title: external_exports.string().optional().describe("Ti\xEAu \u0111\u1EC1, VD '1K \xB7 \u84B2\u7530\u99C5 \u5F92\u6B696\u5206'"),
  kind: external_exports.enum(["rent", "leo", "buy", "stay"]).optional().describe("rent=thu\xEA, leo=nh\xE0 c\xF3 s\u1EB5n \u0111\u1ED3, buy=b\xE1n, stay=homestay"),
  station: external_exports.string().optional().describe("Ga, ch\u1EEF Nh\u1EADt, VD '\u84B2\u7530\u99C5'"),
  station_roma: external_exports.string().optional().describe("T\xEAn ga Latinh cho \u1EA3nh th\u1EBB, VD 'SHIN-TOKOROZAWA'"),
  walk_min: external_exports.number().int().optional().describe("Ph\xFAt \u0111i b\u1ED9 t\u1EDBi ga"),
  address: external_exports.string().optional(),
  rent: external_exports.number().int().optional().describe("Ti\u1EC1n nh\xE0/th\xE1ng (\u5186)"),
  kanri: external_exports.number().int().optional().describe("\u7BA1\u7406\u8CBB (\u5186)"),
  monthly_extra: external_exports.number().int().optional().describe("Ph\xED c\u1ED1 \u0111\u1ECBnh h\u1EB1ng th\xE1ng b\u1EAFt bu\u1ED9c (\u5186, VD \u30EB\u30FC\u30E0\u30B5\u30DD\u30FC\u30C8 2700)"),
  shiki: external_exports.number().optional().describe("\u6577\u91D1 (s\u1ED1 th\xE1ng)"),
  rei: external_exports.number().optional().describe("\u793C\u91D1 (s\u1ED1 th\xE1ng)"),
  broker_fee_rate: external_exports.number().optional().describe("H\u1EC7 s\u1ED1 ph\xED m\xF4i gi\u1EDBi (m\u1EB7c \u0111\u1ECBnh 1.1 = 1 th\xE1ng + thu\u1EBF; 0.55 = gi\u1EA3m 50%; 0 = mi\u1EC5n ph\xED)"),
  layout: external_exports.string().optional().describe("1R/1K/1DK/1LDK\u2026"),
  size_m2: external_exports.number().optional(),
  built_year: external_exports.number().int().optional(),
  floor: external_exports.string().optional(),
  price: external_exports.number().int().optional().describe("Gi\xE1 b\xE1n (\u5186), ch\u1EC9 cho kind=buy"),
  foreigner_ok: external_exports.boolean().optional(),
  zero_initial: external_exports.boolean().optional().describe("0\u5186 \u0111\u1EA7u v\xE0o (kh\xF4ng c\u1ECDc, kh\xF4ng l\u1EC5)"),
  landlord_zero_plan: external_exports.boolean().optional().describe("G\xF3i \u521D\u671F\u8CBB\u75280\u5186 c\u1EE7a ch\u1EE7 nh\xE0 (\u0111\xE3 g\u1ED3m th\xE1ng \u0111\u1EA7u, b\u1EA3o l\xE3nh \u0111\u1EA7u, \u0111\u1ED5i kho\xE1\u2026)"),
  furnished: external_exports.boolean().optional(),
  pet_ok: external_exports.boolean().optional(),
  available: external_exports.boolean().optional().describe("C\xF2n tr\u1ED1ng"),
  confirmed_at: external_exports.string().optional().describe("Ng\xE0y x\xE1c nh\u1EADn c\xF2n tr\u1ED1ng YYYY-MM-DD"),
  hazard_url: external_exports.string().optional(),
  notes: external_exports.string().optional().describe("Ghi ch\xFA n\u1ED9i b\u1ED9 (kh\xF4ng hi\u1EC7n cho kh\xE1ch)"),
  highlights: external_exports.string().optional().describe("\u0110i\u1EC3m n\u1ED5i b\u1EADt, m\u1ED7i d\xF2ng 1 \xFD (hi\u1EC7n tr\xEAn \u1EA3nh th\u1EBB + b\xE0i \u0111\u0103ng)"),
  card_text: external_exports.record(external_exports.string()).optional().describe("Ch\u1EEF s\u1EEDa ri\xEAng tr\xEAn \u1EA3nh th\u1EBB (b\u1EA3n Vi\u1EC7t), kho\xE1: area, stjp, layout, size, price, priceSub, rs, ic, flag, chip, b0..b5. Chu\u1ED7i r\u1ED7ng = \u1EA9n d\xF2ng. G\u1EEDi {} \u0111\u1EC3 v\u1EC1 ch\u1EEF g\u1ED1c (gi\u1EEF \u1EA3nh \u0111\xE3 ch\u1ECDn v\xE0 b\u1EA3n ti\u1EBFng Anh)."),
  card_text_en: external_exports.record(external_exports.string()).optional().describe("Ch\u1EEF s\u1EEDa ri\xEAng tr\xEAn \u1EA3nh th\u1EBB b\u1EA3n ti\u1EBFng Anh (render_card lang: en), c\xF9ng kho\xE1 nh\u01B0 card_text. G\u1EEDi {} \u0111\u1EC3 v\u1EC1 ch\u1EEF g\u1ED1c."),
  source_text: external_exports.string().optional().describe("Text g\u1ED1c t\u1EEB REINS/ATBB"),
  source_url: external_exports.string().optional().describe("Link tin g\u1ED1c (Leopalace, SUUMO\u2026): tool t\u1EF1 m\u1EDF l\u1EA1i 2 l\u1EA7n/ng\xE0y \u0111\u1EC3 bi\u1EBFt c\u0103n \u0111\xE3 c\xF3 ng\u01B0\u1EDDi thu\xEA"),
  source_title: external_exports.string().optional().describe("Ti\xEAu \u0111\u1EC1 trang tin g\u1ED1c l\xFAc th\xEAm c\u0103n (d\xF9ng \u0111\u1EC3 nh\u1EADn ra tin \u0111\xE3 g\u1EE1)"),
  web_published: external_exports.boolean().optional().describe("Hi\u1EC7n \u1EDF m\u1EE5c Nh\xE0 m\u1EABu tr\xEAn baryuu.com. CH\u1EC8 b\u1EADt khi Long \u0111\u1ED3ng \xFD."),
  ad_months: external_exports.number().optional().describe("AD/\u5E83\u544A\u6599 theo th\xE1ng (3 = AD300%). N\u1ED9i b\u1ED9, kh\xF4ng bao gi\u1EDD \u0111\u01B0a v\xE0o b\xE0i \u0111\u0103ng/web."),
  ad_allowed: external_exports.boolean().optional().describe("\u5E83\u544A\u8EE2\u8F09\u53EF: \u7BA1\u7406\u4F1A\u793E cho ph\xE9p qu\u1EA3ng c\xE1o. C\u1EA7n true \u0111\u1EC3 l\xEAn web/\u0111\u0103ng nh\xF3m."),
  web_optout: external_exports.boolean().optional().describe("true = kh\xF4ng t\u1EF1 \u0111\u0103ng c\u0103n n\xE0y l\xEAn web d\xF9 \u0111\u1EA1t ti\xEAu ch\xED")
};
var KANTO_PREFS2 = ["\u6771\u4EAC\u90FD", "\u57FC\u7389\u770C", "\u5343\u8449\u770C", "\u795E\u5948\u5DDD\u770C"];
var KANTO_GUESS = [
  ["\u795E\u5948\u5DDD\u770C", /神奈川|横浜|川崎|相模原|横須賀|藤沢|茅[ヶケ]崎|厚木|海老名|鎌倉|平塚|小田原|座間|綾瀬|伊勢原|秦野|武蔵小杉|溝の口|yokohama|kawasaki|kanagawa|sagamihara|fujisawa/i],
  ["\u57FC\u7389\u770C", /埼玉|さいたま|大宮|浦和|川口|蕨|戸田|川越|所沢|越谷|草加|春日部|上尾|朝霞|和光|新座|志木|ふじみ野|入間|狭山|熊谷|三郷|八潮|saitama|omiya|urawa|kawaguchi|warabi|kawagoe|tokorozawa|koshigaya/i],
  ["\u5343\u8449\u770C", /千葉|船橋|市川|松戸|柏|浦安|行徳|習志野|八千代|流山|我孫子|鎌[ケヶ]谷|市原|佐倉|成田|木更津|津田沼|chiba|funabashi|ichikawa|matsudo|kashiwa|urayasu/i],
  ["OUT", /北海道|札幌|仙台|宮城|大阪|名古屋|愛知|(?<!東)京都|兵庫|神戸|広島|福岡|博多|静岡|浜松|茨城|水戸|つくば|群馬|栃木|宇都宮|osaka|nagoya|aichi|kyoto|kobe|fukuoka|hakata|sapporo|sendai|hiroshima/i],
  ["\u6771\u4EAC\u90FD", /東京|千代田|中央区|港区|新宿|文京|台東|墨田|江東|品川|目黒|大田区|世田谷|渋谷|中野|杉並|豊島|北区|荒川|板橋|練馬|足立|葛飾|江戸川|八王子|立川|町田|府中|調布|三鷹|武蔵野|吉祥寺|小平|西東京|田無|東久留米|清瀬|東村山|日野|多摩|稲城|狛江|小金井|国立|昭島|青梅|池袋|上野|秋葉原|高田馬場|大久保|赤羽|王子|北千住|錦糸町|亀戸|葛西|蒲田|大塚|巣鴨|日暮里|高円寺|荻窪|浅草|両国|押上|五反田|恵比寿|田町|神田|大森|大井町|十条|田端|南千住|駒込|目白|市ヶ谷|飯田橋|tokyo|ikebukuro|shinjuku|shibuya|ueno|akabane|takadanobaba/i]
];
var prefOfProp = (p) => {
  const m = String(p.address || "").match(/^(東京都|北海道|(?:大阪|京都)府|.{2,3}県)/);
  if (m) return m[1];
  const t = [p.address, p.station, p.station_roma, p.title].filter(Boolean).join(" ");
  return t && KANTO_GUESS.find(([, re]) => re.test(t))?.[0] || "";
};
var isKanto2 = (p) => KANTO_PREFS2.includes(prefOfProp(p));
server.registerTool("list_properties", {
  title: "Danh s\xE1ch c\u0103n nh\xE0",
  description: "Li\u1EC7t k\xEA c\u0103n nh\xE0 (g\u1ECDn, m\u1EB7c \u0111\u1ECBnh 20 c\u0103n). status: available (c\xF2n tr\u1ED1ng, m\u1EB7c \u0111\u1ECBnh), stale (c\u1EA7n x\xE1c nh\u1EADn l\u1EA1i), rented (\u0111\xE3 h\u1EBFt), all. sort=best: c\u0103n t\u1ED1t nh\u1EA5t tr\u01B0\u1EDBc (AD cao, \u0111\u1EA7u v\xE0o th\u1EA5p / 0\u5186, nh\u1EADn ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i) \u2014 d\xF9ng \u0111\u1EC3 ch\u1ECDn c\u0103n \u0111\u0103ng b\xE0i. postable=true: ch\u1EC9 c\u0103n \u0111\u0103ng \u0111\u01B0\u1EE3c (\u5E83\u544A\u8EE2\u8F09\u53EF + c\xF2n tr\u1ED1ng + x\xE1c nh\u1EADn \u2264 7 ng\xE0y). kanto_only: ch\u1EC9 c\u0103n \u1EDF \u6771\u4EAC\u90FD/\u57FC\u7389\u770C/\u5343\u8449\u770C/\u795E\u5948\u5DDD\u770C; ad_only: ch\u1EC9 c\u0103n c\xF3 AD > 0 \u2014 c\u1EA3 hai m\u1EB7c \u0111\u1ECBnh TRUE khi sort=best ho\u1EB7c postable=true, c\xF2n l\u1EA1i m\u1EB7c \u0111\u1ECBnh false (VD x\xE1c nh\u1EADn ph\xF2ng tr\u1ED1ng th\xEC th\u1EA5y m\u1ECDi c\u0103n). C\u0103n can_post=false (c\u1EA5m \u0111\u0103ng) ch\u1EC9 d\xF9ng trong tool / gi\u1EDBi thi\u1EC7u ri\xEAng. AD (ad_months) l\xE0 n\u1ED9i b\u1ED9, kh\xF4ng \u0111\u01B0a v\xE0o b\xE0i. full=true: \u0111\u1EE7 tr\u01B0\u1EDDng. fields: ch\u1ECDn tr\u01B0\u1EDDng.",
  inputSchema: {
    status: external_exports.enum(["available", "stale", "rented", "all"]).optional(),
    query: external_exports.string().optional().describe("T\xECm theo ti\xEAu \u0111\u1EC1/ga/\u0111\u1ECBa ch\u1EC9"),
    limit: external_exports.number().int().optional().describe("M\u1EB7c \u0111\u1ECBnh 20"),
    fields: external_exports.array(external_exports.string()).optional().describe("Ch\u1EC9 l\u1EA5y c\xE1c tr\u01B0\u1EDDng n\xE0y, VD ['id','title','rent','stale']"),
    full: external_exports.boolean().optional().describe("true = \u0111\u1EE7 tr\u01B0\u1EDDng (t\u1ED1n token h\u01A1n)"),
    sort: external_exports.enum(["new", "best"]).optional().describe("new = m\u1EDBi c\u1EADp nh\u1EADt (m\u1EB7c \u0111\u1ECBnh), best = t\u1ED1t nh\u1EA5t \u0111\u1EC3 \u0111\u0103ng"),
    postable: external_exports.boolean().optional().describe("true = ch\u1EC9 c\u0103n \u0111\u0103ng \u0111\u01B0\u1EE3c c\xF4ng khai"),
    kanto_only: external_exports.boolean().optional().describe("true = ch\u1EC9 c\u0103n Kanto (Tokyo, Saitama, Chiba, Kanagawa). M\u1EB7c \u0111\u1ECBnh true khi sort=best ho\u1EB7c postable=true"),
    ad_only: external_exports.boolean().optional().describe("true = ch\u1EC9 c\u0103n c\xF3 AD (ad_months > 0). M\u1EB7c \u0111\u1ECBnh true khi sort=best ho\u1EB7c postable=true")
  },
  annotations: { readOnlyHint: true }
}, async ({ status = "available", query, limit = 20, fields, full, sort = "new", postable, kanto_only, ad_only }) => {
  const pickMode = sort === "best" || !!postable;
  kanto_only ??= pickMode;
  ad_only ??= pickMode;
  const PROP_COLS = "id,title,kind,available,station,station_roma,walk_min,address,layout,size_m2,rent,kanri,monthly_extra,shiki,rei,price,zero_initial,landlord_zero_plan,broker_fee_rate,furnished,foreigner_ok,ad_allowed,web_published,confirmed_at,checked_at,photos,plan_photo,notes,source_url,ad_months,check_note,created_at,updated_at";
  const baseFilters = status === "available" ? [{ col: "available", op: "eq", value: true }] : status === "rented" ? [{ col: "available", op: "eq", value: false }] : [];
  let rows = [];
  if (sort === "new" && !query && !postable && !kanto_only && !ad_only && status !== "stale") {
    rows = await sel("properties", { select: PROP_COLS, filters: baseFilters, order: { col: "updated_at", asc: false }, limit: Math.min(1e3, Math.max(limit, 50)) });
  } else {
    let last = "00000000-0000-0000-0000-000000000000";
    for (let i = 0; i < 60; i++) {
      const page = await sel("properties", { select: PROP_COLS, filters: [...baseFilters, { col: "id", op: "gt", value: last }], order: { col: "id", asc: true }, limit: 1e3 });
      rows.push(...page);
      if (page.length < 1e3) break;
      last = page[page.length - 1].id;
    }
    if (sort === "new") rows.sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")));
  }
  if (status === "available") rows = rows.filter((p) => p.available);
  if (status === "stale") rows = rows.filter(isStale);
  if (status === "rented") rows = rows.filter((p) => !p.available);
  if (query) {
    const q = query.toLowerCase();
    rows = rows.filter((p) => [p.title, p.station, p.address, p.notes].join(" ").toLowerCase().includes(q));
  }
  if (postable) rows = rows.filter(canPost);
  let hidden = "";
  if (kanto_only) {
    const n = rows.length;
    rows = rows.filter(isKanto2);
    if (n - rows.length) hidden += ` \xB7 \u1EA9n ${n - rows.length} c\u0103n ngo\xE0i Kanto/ch\u01B0a r\xF5 khu v\u1EF1c`;
  }
  if (ad_only) {
    const n = rows.length;
    rows = rows.filter((p) => +p.ad_months > 0);
    if (n - rows.length) hidden += ` \xB7 \u1EA9n ${n - rows.length} c\u0103n ch\u01B0a c\xF3 AD`;
  }
  if (sort === "best") rows = [...rows].sort(dealCmp);
  const BRIEF = ["id", "title", "kind", "available", "station", "walk_min", "layout", "size_m2", "rent", "kanri", "zero_initial", "foreigner_ok", "ad_allowed", "can_post", "web_published", "stale", "days_since_confirmed", "photos", "initial_cost_est", ...sort === "best" ? ["ad_months", "deal", "deal_score"] : []];
  const more = rows.length > limit ? ` (hi\u1EC7n ${limit}, th\xEAm limit/query \u0111\u1EC3 xem ti\u1EBFp)` : "";
  return ok(rows.slice(0, limit).map(propSummary).map((p) => pickFields(p, fields?.length ? fields : full ? null : BRIEF)), `${rows.length} c\u0103n${more}${hidden}`);
});
var isLeoHome = (p) => p.kind === "leo" || p.kind === "rent" && !!p.furnished;
server.registerTool("find_homes", {
  title: "T\xECm c\u0103n cho kh\xE1ch (t\u1EE9c th\xEC)",
  description: "D\xD9NG \u0110\u1EA6U TI\xCAN khi Long nh\u1EDD t\xECm nh\xE0 cho kh\xE1ch: l\u1ECDc c\u1EA3 kho c\u0103n c\u1EE7a app trong ~1\u20133 gi\xE2y. place = ga / \u0111\u1ECBa ch\u1EC9 / t\xEAn tr\u01B0\u1EDDng / m\xE3 b\u01B0u \u0111i\u1EC7n / ho\u1EB7c d\xE1n c\u1EA3 tin nh\u1EAFn kh\xE1ch (t\u1EF1 \u0111\u1ECDc ng\xE2n s\xE1ch, s\u1ED1 ng\u01B0\u1EDDi). Tr\u1EA3 top c\u0103n k\xE8m kho\u1EA3ng c\xE1ch + th\u1EDDi gian \u01AF\u1EDAC T\xCDNH, gi\xE1 g\u1ED3m ph\xED, \u0111\u1EA7u v\xE0o, AD, link ngu\u1ED3n, link Google Maps \u0111\u01B0\u1EDDng \u0111i. M\u1EB7c \u0111\u1ECBnh: c\xF2n tr\u1ED1ng, AD \u2265 50%, \u2264 25 man, nh\xE0 th\u01B0\u1EDDng \u1EDF Kanto + Leo to\xE0n qu\u1ED1c, x\u1EBFp g\u1EA7n + AD cao + \u0111\u1EA7u v\xE0o th\u1EA5p. Ch\u1EC9 m\u1EDF ATBB/ITANDI b\u1EB1ng tr\xECnh duy\u1EC7t khi k\u1EBFt qu\u1EA3 \xEDt h\u01A1n c\u1EA7n. need_check=true: c\u0103n ch\u01B0a g\u1ECDi \u7BA1\u7406\u4F1A\u793E x\xE1c nh\u1EADn trong 7 ng\xE0y \u2192 g\u1ECDi tr\u01B0\u1EDBc khi g\u1EEDi kh\xE1ch.",
  inputSchema: {
    place: external_exports.string().optional().describe("Ga / \u0111\u1ECBa ch\u1EC9 / t\xEAn tr\u01B0\u1EDDng / m\xE3 b\u01B0u \u0111i\u1EC7n, ho\u1EB7c c\u1EA3 tin nh\u1EAFn kh\xE1ch"),
    budget_man: external_exports.number().optional().describe("Ng\xE2n s\xE1ch t\u1ED1i \u0111a / th\xE1ng (g\u1ED3m ph\xED), \u0111\u01A1n v\u1ECB man. B\u1ECF tr\u1ED1ng = l\u1EA5y t\u1EEB tin nh\u1EAFn ho\u1EB7c 25"),
    layout: external_exports.enum(["1k", "1dk", "2"]).optional().describe("1k = 1R/1K \xB7 1dk = 1DK/1LDK \xB7 2 = 2K tr\u1EDF l\xEAn"),
    people: external_exports.number().int().optional(),
    km: external_exports.number().optional().describe("B\xE1n k\xEDnh quanh place, m\u1EB7c \u0111\u1ECBnh 3 km (t\u1EF1 n\u1EDBi t\u1EDBi 6 km n\u1EBFu < 5 c\u0103n)"),
    max_min: external_exports.number().int().optional().describe("Th\u1EDDi gian \u0111i (\u01AF\u1EDAC T\xCDNH: \u0111i b\u1ED9 t\u1EDBi ga c\u1EE7a c\u0103n + t\xE0u) t\u1EDBi place t\u1ED1i \u0111a, ph\xFAt \u2014 VD 20: l\u1EA5y c\u1EA3 c\u0103n xa h\u01A1n nh\u01B0ng \u0111i t\xE0u ~20 ph\xFAt; b\u1ECF qua km"),
    ad_min: external_exports.number().optional().describe("AD t\u1ED1i thi\u1EC3u (th\xE1ng), m\u1EB7c \u0111\u1ECBnh 0.5"),
    zero_initial: external_exports.boolean().optional().describe("true = ch\u1EC9 0 c\u1ECDc 0 l\u1EC5"),
    kind: external_exports.enum(["any", "rent", "leo"]).optional().describe("Nh\xE0 th\u01B0\u1EDDng / Leo (c\xF3 \u0111\u1ED3) / c\u1EA3 hai (m\u1EB7c \u0111\u1ECBnh)"),
    size_min: external_exports.number().optional().describe("Di\u1EC7n t\xEDch t\u1ED1i thi\u1EC3u (\u33A1)"),
    campaign: external_exports.enum(["double", "free1", "free2", "rei0"]).optional().describe("\u01AFu \u0111\xE3i (ch\u1EE7 y\u1EBFu nh\xE0 Leo): double = \u30C0\u30D6\u30EB\u5272 (\u793C\u91D10 + th\xE1ng \u0111\u1EA7u), free1 / free2 = mi\u1EC5n \u2265 1 / \u2265 2 th\xE1ng ti\u1EC1n nh\xE0, rei0 = \u793C\u91D1 0"),
    pet: external_exports.boolean().optional(),
    walk_max: external_exports.number().int().optional().describe("\u0110i b\u1ED9 t\u1EDBi ga t\u1ED1i \u0111a (ph\xFAt)"),
    limit: external_exports.number().int().optional().describe("M\u1EB7c \u0111\u1ECBnh 10"),
    one_floor: external_exports.boolean().optional().describe("true = b\u1ECF c\u0103n 2 t\u1EA7ng (\u30E1\u30BE\u30CD\u30C3\u30C8) / c\xF3 g\xE1c (\u30ED\u30D5\u30C8)")
  },
  annotations: { readOnlyHint: true }
}, async ({ one_floor, place, budget_man, layout, people, size_min, campaign, max_min, km = 3, ad_min = 0.5, zero_initial, kind = "any", pet, walk_max, limit = 10 }) => {
  const t0 = Date.now();
  let origin = null;
  if (place) {
    try {
      origin = await geocodeText(place);
    } catch (e2) {
      return ok(`Kh\xF4ng t\xECm ra \u0111\u1ECBa \u0111i\u1EC3m "${place}". Th\u1EED t\xEAn ga ti\u1EBFng Nh\u1EADt (VD \u6C60\u888B\u99C5), \u0111\u1ECBa ch\u1EC9 (VD \u5DDD\u53E3\u5E02\u6804\u753A) ho\u1EB7c t\xEAn tr\u01B0\u1EDDng.`);
    }
  }
  const budget = Math.min(25, budget_man || origin?.budgetMan || 25) * 1e4;
  const ppl = people || origin?.people || null;
  const lay = layout || (ppl >= 3 ? "2" : null);
  const monthly = (p) => (+p.rent || 0) + (+p.kanri || 0) + (+p.monthly_extra || 0);
  const want = Math.max(limit * 3, 30);
  const HOME_COLS = "id,title,kind,station,walk_min,address,layout,size_m2,rent,kanri,monthly_extra,shiki,rei,zero_initial,landlord_zero_plan,broker_fee_rate,furnished,foreigner_ok,foreigner_note,multi_floor,pet_ok,ad_allowed,ad_months,confirmed_at,source_url,source_text,lat,lon";
  const args = { lat: origin?.lat, lon: origin?.lon, budget, ad_min, layout: lay, size_min, kind, zero: !!zero_initial, walk_max, campaign, limit: want };
  if (max_min && origin) km = Math.min(25, Math.max(2, (max_min - 8) * 0.6 / 1.25));
  let radius = km, hits = [];
  for (; ; ) {
    hits = (await api({ op: "find_homes", args: { ...args, km: radius }, select: HOME_COLS })).rows || [];
    if (!origin || max_min || hits.length >= 5 || radius >= 6) break;
    radius = Math.min(6, radius + 1.5);
  }
  let leoNote = "";
  if (origin && hits.length < 5 && kind !== "rent") {
    try {
      const job = (await api({ op: "insert", table: "ext_jobs", values: { kind: "leo-near", args: { lat: origin.lat, lon: origin.lon, km: Math.min(radius, 5), label: origin.label } } })).rows?.[0];
      let st = null;
      for (let i = 0; job && i < 24; i++) {
        await new Promise((r) => setTimeout(r, 5e3));
        st = (await api({ op: "select", table: "ext_jobs", select: "status,result", filters: [{ col: "id", op: "eq", value: job.id }], limit: 1 })).rows?.[0];
        if (st && (st.status === "done" || st.status === "error")) break;
      }
      if (st?.status === "done") {
        leoNote = ` \u0110\xE3 nh\u1EDD ti\u1EC7n \xEDch l\u1EA5y th\xEAm nh\xE0 Leo quanh \u0111\xE2y: +${st.result?.added || 0} c\u0103n m\u1EDBi.`;
        if (st.result?.added) hits = (await api({ op: "find_homes", args: { ...args, km: radius }, select: HOME_COLS })).rows || [];
      } else if (st?.status === "error") leoNote = ` Nh\u1EDD ti\u1EC7n \xEDch l\u1EA5y Leo b\u1ECB l\u1ED7i: ${st.result?.error || "?"} (c\xF3 th\u1EC3 trang Leo h\u1EBFt phi\xEAn).`;
      else leoNote = " \u0110\xE3 nh\u1EDD ti\u1EC7n \xEDch l\u1EA5y nh\xE0 Leo nh\u01B0ng ch\u01B0a xong sau 2 ph\xFAt (m\xE1y Long t\u1EAFt / ti\u1EC7n \xEDch ch\u01B0a ch\u1EA1y) \u2014 t\xECm l\u1EA1i sau \xEDt ph\xFAt.";
    } catch (e2) {
      leoNote = ` Kh\xF4ng x\u1EBFp \u0111\u01B0\u1EE3c vi\u1EC7c l\u1EA5y Leo: ${e2.message || e2}.`;
    }
  }
  let rows = hits;
  if (pet) rows = rows.filter((p) => p.pet_ok);
  if (one_floor) rows = rows.filter((p) => !p.multi_floor);
  if (max_min && origin) rows = rows.filter((p) => p._d != null && travelMin(p._d, p).min <= max_min);
  const totalTxt = hits.length >= want ? `${want}+` : String(rows.length);
  const seenKey = /* @__PURE__ */ new Set();
  rows = rows.filter((p) => {
    const k = String(p.title || "").normalize("NFKC").replace(/\s+/g, "") + "|" + monthly(p);
    if (seenKey.has(k)) return false;
    seenKey.add(k);
    return true;
  });
  const out = rows.slice(0, limit).map((p) => {
    const t = p._d != null ? travelMin(p._d, p) : null;
    return {
      id: p.id,
      title: p.title,
      kind: isLeoHome(p) ? "Leo/c\xF3 \u0111\u1ED3" : "nh\xE0 th\u01B0\u1EDDng",
      layout: p.layout,
      m2: p.size_m2,
      area: (([, a, b]) => a + (b || ""))(String(p.address || "").trim().match(/^(東京都|北海道|京都府|大阪府|.{2,3}県)\s*([^0-9０-９−\-－]+?(?:市[^0-9０-９−\-－]+?区|市|区|郡[^0-9０-９−\-－]+?[町村]|町|村))?/) || [, ""]) || void 0,
      multi_floor: p.multi_floor || void 0,
      foreigner: p.foreigner_note || (p.foreigner_ok ? "\u53EF" : "kh\xF4ng ghi \u2014 h\u1ECFi \u7BA1\u7406\u4F1A\u793E"),
      station: p.station ? `${p.station}${p.walk_min ? ` \u5F92\u6B69${p.walk_min}\u5206` : ""}` : void 0,
      monthly_man: +(monthly(p) / 1e4).toFixed(1),
      initial_man: +(initialCost(p).total / 1e4).toFixed(1),
      zero_initial: !!p.zero_initial || void 0,
      ad: `${Math.round((+p.ad_months || 0) * 100)}%`,
      campaign: leoCampaign(p).text || void 0,
      can_post: !!p.ad_allowed,
      need_check: isStale(p) || void 0,
      ...t ? { km: +p._d.toFixed(2), travel: `${t.mode === "walk" ? "\u0111i b\u1ED9" : "t\xE0u"} \u2248 ${t.min} ph\xFAt (\u01B0\u1EDBc t\xEDnh)`, route: `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lon}&destination=${p.lat},${p.lon}&travelmode=transit` } : {},
      source: p.source_url || void 0
    };
  });
  const head = `${totalTxt} c\u0103n h\u1EE3p${origin ? ` trong ${radius} km quanh ${origin.label}` : ""} (t\xECm trong database, ${((Date.now() - t0) / 1e3).toFixed(1)} gi\xE2y) \xB7 l\u1ECDc: \u2264 ${budget / 1e4} man, AD \u2265 ${Math.round(ad_min * 100)}%${lay ? `, s\u01A1 \u0111\u1ED3 ${lay}` : ""}${size_min ? `, \u2265 ${size_min}\u33A1` : ""}${zero_initial ? ", 0\u5186" : ""}${kind !== "any" ? `, ${kind}` : ""}. need_check = g\u1ECDi \u7BA1\u7406\u4F1A\u793E x\xE1c nh\u1EADn tr\u01B0\u1EDBc khi g\u1EEDi kh\xE1ch.${rows.length < 3 ? " \xCDt c\u0103n \u2192 c\xF3 th\u1EC3 m\u1EDF ITANDI/ATBB t\xECm th\xEAm (ho\u1EB7c n\u1EDBi b\xE1n k\xEDnh / gi\xE1)." : ""}${leoNote}`;
  return ok(out, head);
});
server.registerTool(
  "get_property",
  { title: "Chi ti\u1EBFt c\u0103n", description: "To\xE0n b\u1ED9 th\xF4ng tin m\u1ED9t c\u0103n, g\u1ED3m link \u1EA3nh. source_text (text g\u1ED1c d\xE0i) ch\u1EC9 tr\u1EA3 khi include_source_text=true.", inputSchema: { id: external_exports.string(), include_source_text: external_exports.boolean().optional() }, annotations: { readOnlyHint: true } },
  async ({ id, include_source_text }) => {
    const { source_text, thumbs, user_id, ...p } = await one("properties", id);
    return ok({ ...p, ...include_source_text ? { source_text } : { source_text_chars: (source_text || "").length || void 0 }, photo_urls: (p.photos || []).map(photoUrl), plan_url: p.plan_photo ? photoUrl(p.plan_photo) : null, stale: isStale(p) });
  }
);
server.registerTool("save_property", {
  title: "Th\xEAm / s\u1EEDa c\u0103n",
  description: "Kh\xF4ng c\xF3 id \u2192 th\xEAm c\u0103n m\u1EDBi (c\u1EA7n title; ch\u1EC9 g\u1EEDi confirmed_at = h\xF4m nay khi \u0111\xE3 ch\u1EAFc c\u0103n c\xF2n tr\u1ED1ng \u2014 \u0111\u1EC3 tr\u1ED1ng th\xEC c\u0103n kh\xF4ng t\u1EF1 l\xEAn web). C\xF3 id \u2192 ch\u1EC9 c\u1EADp nh\u1EADt c\xE1c tr\u01B0\u1EDDng \u0111\u01B0\u1EE3c g\u1EEDi.",
  inputSchema: { id: external_exports.string().optional(), ...PROP_FIELDS }
}, async ({ id, card_text_en, ...f }) => {
  const v = clean(f);
  if (id) {
    const old = await one("properties", id);
    if (v.web_published === true && !(v.ad_allowed ?? old.ad_allowed)) throw new Error("Kh\xF4ng th\u1EC3 \u0111\u0103ng l\xEAn baryuu.com khi ch\u01B0a c\xF3 \u5E83\u544A\u8EE2\u8F09\u53EF (ad_allowed = true).");
    if (v.ad_allowed === false) {
      v.web_published = false;
      v.web_auto = false;
    }
    if (v.card_text || card_text_en) {
      const oldCt = old.card_text || {};
      const keep = Object.fromEntries(Object.entries(oldCt).filter(([k]) => k.startsWith("_")));
      v.card_text = { ...v.card_text ? { ...keep, ...v.card_text } : oldCt, ...card_text_en ? { _en: card_text_en } : {} };
    }
    return ok(propSummary(await upd("properties", id, v)), "\u0110\xE3 c\u1EADp nh\u1EADt c\u0103n.");
  }
  if (card_text_en) v.card_text = { ...v.card_text || {}, _en: card_text_en };
  if (v.web_published === true && !v.ad_allowed) throw new Error("Kh\xF4ng th\u1EC3 \u0111\u0103ng l\xEAn baryuu.com khi ch\u01B0a c\xF3 \u5E83\u544A\u8EE2\u8F09\u53EF (ad_allowed = true).");
  if (!v.title) throw new Error("C\u1EA7n title khi th\xEAm c\u0103n m\u1EDBi.");
  const row = { kind: "rent", available: true, confirmed_at: null, foreigner_ok: null, kanri: 0, photos: [], ...v };
  return ok(propSummary((await ins("properties", row))[0]), "\u0110\xE3 th\xEAm c\u0103n.");
});
server.registerTool("publish_web", {
  title: "\u0110\u01B0a c\u0103n l\xEAn / \u1EA9n kh\u1ECFi baryuu.com",
  description: "publish=true: \u0111\u01B0a c\u0103n l\xEAn m\u1EE5c Nh\xE0 m\u1EABu (ch\u1EC9 c\u0103n c\xF2n tr\u1ED1ng, kh\xF4ng tr\xF9ng link ngu\u1ED3n v\u1EDBi c\u0103n \u0111\xE3 c\xF3 tr\xEAn web). publish=false: \u1EA9n kh\u1ECFi web (kh\xF4ng t\u1EF1 \u0111\u0103ng l\u1EA1i). D\xF9ng ids ho\u1EB7c all_available=true. CH\u1EC8 l\xE0m khi Long y\xEAu c\u1EA7u. Web ch\u1EC9 hi\u1EC7n c\u0103n c\xF3 \u1EA3nh v\xE0 x\xE1c nh\u1EADn c\xF2n tr\u1ED1ng trong 7 ng\xE0y.",
  inputSchema: { ids: external_exports.array(external_exports.string()).optional(), all_available: external_exports.boolean().optional(), publish: external_exports.boolean() }
}, async ({ ids, all_available, publish }) => {
  const rows = await sel("properties", { select: "id,title,available,web_published,source_url,ad_allowed", limit: 1e3 });
  const pick = all_available ? rows.filter((p) => p.available) : rows.filter((p) => (ids || []).includes(p.id));
  let targets, skippedNoAd = [];
  if (publish) {
    const onWeb = new Set(rows.filter((p) => p.web_published && p.source_url).map((p) => p.source_url));
    skippedNoAd = pick.filter((p) => p.available && !p.web_published && !p.ad_allowed).map((p) => p.title);
    targets = pick.filter((p) => {
      if (!p.available || !p.ad_allowed || p.web_published || p.source_url && onWeb.has(p.source_url)) return false;
      if (p.source_url) onWeb.add(p.source_url);
      return true;
    });
  } else targets = pick.filter((p) => p.web_published);
  for (const p of targets) await upd("properties", p.id, publish ? { web_published: true, web_optout: false } : { web_published: false, web_optout: true, web_auto: false });
  return ok(
    { changed: targets.length, titles: targets.map((p) => p.title), skipped_not_ad_allowed: skippedNoAd },
    `${publish ? "\u0110\xE3 \u0111\u01B0a l\xEAn web" : "\u0110\xE3 \u1EA9n kh\u1ECFi web"} ${targets.length} c\u0103n.${skippedNoAd.length ? ` \u26D4 B\u1ECF qua ${skippedNoAd.length} c\u0103n ch\u01B0a c\xF3 \u5E83\u544A\u8EE2\u8F09\u53EF.` : ""}`
  );
});
server.registerTool("set_property_status", {
  title: "X\xE1c nh\u1EADn c\xF2n tr\u1ED1ng / \u0110\xE3 cho thu\xEA",
  description: "still_available: x\xE1c nh\u1EADn h\xF4m nay c\u0103n v\u1EABn c\xF2n tr\u1ED1ng. rented: chuy\u1EC3n sang \u0110\xE3 c\xF3 ng\u01B0\u1EDDi thu\xEA (trang \u0111\u1EC1 xu\u1EA5t v\xE0 baryuu.com hi\u1EC7n nh\xE3n \u0111\xE3 thu\xEA, web t\u1EF1 \u1EA9n sau 14 ng\xE0y).",
  inputSchema: { id: external_exports.string(), status: external_exports.enum(["still_available", "rented"]) }
}, async ({ id, status }) => ok(propSummary(await upd("properties", id, status === "rented" ? { available: false, confirmed_at: today() } : { available: true, confirmed_at: today() })), status === "rented" ? "\u0110\xE3 chuy\u1EC3n sang H\u1EBFt." : "\u0110\xE3 x\xE1c nh\u1EADn c\xF2n tr\u1ED1ng h\xF4m nay."));
server.registerTool("delete_property", {
  title: "Xo\xE1 c\u0103n",
  description: "Xo\xE1 h\u1EB3n c\u0103n v\xE0 \u1EA3nh c\u1EE7a n\xF3. Kh\xF4ng kh\xF4i ph\u1EE5c \u0111\u01B0\u1EE3c. C\u0103n \u0111\xE3 cho thu\xEA th\xEC n\xEAn d\xF9ng set_property_status=rented thay v\xEC xo\xE1. H\u1ECFi Long tr\u01B0\u1EDBc.",
  inputSchema: { id: external_exports.string() },
  annotations: { destructiveHint: true }
}, async ({ id }) => {
  const p = await one("properties", id);
  await del("properties", id);
  if (p.photos?.length) await api({ op: "remove_files", paths: p.photos.filter((x) => !/^https?:|^data:/.test(x)) }).catch(() => {
  });
  return ok(`\u0110\xE3 xo\xE1 c\u0103n "${p.title}".`);
});
var MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif", ".svg": "image/svg+xml" };
server.registerTool("add_property_photo", {
  title: "Th\xEAm \u1EA3nh cho c\u0103n",
  description: "T\u1EA3i \u1EA3nh (file tr\xEAn m\xE1y ho\u1EB7c URL) l\xEAn c\u0103n. as_plan=true: \u0111\xE1nh d\u1EA5u l\xE0 s\u01A1 \u0111\u1ED3 \u9593\u53D6\u308A (\u1EA3nh th\u1EBB \u0111\u1EB7t s\u01A1 \u0111\u1ED3 \u0111\xFAng ch\u1ED7). as_cover=true: l\xE0m \u1EA3nh b\xECa.",
  inputSchema: { property_id: external_exports.string(), file_path: external_exports.string().optional(), url: external_exports.string().optional(), as_plan: external_exports.boolean().optional(), as_cover: external_exports.boolean().optional() }
}, async ({ property_id, file_path, url, as_plan, as_cover }) => {
  let buf, ct;
  if (file_path) {
    const fp = resolve(file_path);
    buf = readFileSync3(fp);
    ct = MIME[extname(fp).toLowerCase()];
    if (!ct) throw new Error("Ch\u1EC9 nh\u1EADn \u1EA3nh jpg/png/webp/gif/avif/svg");
  } else if (url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Kh\xF4ng t\u1EA3i \u0111\u01B0\u1EE3c \u1EA3nh: HTTP ${r.status}`);
    buf = Buffer.from(await r.arrayBuffer());
    ct = (r.headers.get("content-type") || "image/jpeg").split(";")[0];
  } else throw new Error("C\u1EA7n file_path ho\u1EB7c url.");
  if (as_plan && !/svg/.test(ct)) ({ buf, contentType: ct } = cropPlanBuffer(buf, ct));
  const up = await api({ op: "upload", property_id, base64: Buffer.from(buf).toString("base64"), content_type: ct });
  const p = await one("properties", property_id);
  const photos = as_cover ? [up.path, ...p.photos || []] : [...p.photos || [], up.path];
  const saved = await upd("properties", property_id, { photos, ...as_plan ? { plan_photo: up.path } : {} });
  return ok({ path: up.path, url: up.url, photos: saved.photos.length, plan_photo: saved.plan_photo }, "\u0110\xE3 th\xEAm \u1EA3nh.");
});
var CLIENT_FIELDS = {
  name: external_exports.string().optional(),
  channel: external_exports.string().optional().describe("facebook/zalo/line/phone/email/other"),
  contact: external_exports.string().optional(),
  need: external_exports.enum(["rent", "leo", "buy", "stay"]).optional(),
  stage: external_exports.enum(Object.keys(STAGES)).optional().describe(Object.entries(STAGES).map(([k, v]) => `${k}=${v}`).join(", ")),
  area: external_exports.string().optional(),
  budget: external_exports.string().optional().describe("VD '7 man'"),
  move_in: external_exports.string().optional().describe("YYYY-MM-DD"),
  people: external_exports.number().int().optional(),
  visa: external_exports.string().optional(),
  visa_expiry: external_exports.string().optional(),
  source: external_exports.string().optional(),
  contract_end: external_exports.string().optional(),
  next_action: external_exports.string().optional(),
  next_action_at: external_exports.string().optional().describe("YYYY-MM-DD"),
  notes: external_exports.string().optional(),
  lang: external_exports.enum(["vi", "en", "ja"]).optional()
};
server.registerTool("list_clients", {
  title: "Danh s\xE1ch kh\xE1ch",
  description: "stage: active (\u0111ang x\u1EED l\xFD, m\u1EB7c \u0111\u1ECBnh), all, ho\u1EB7c m\u1ED9t b\u01B0\u1EDBc c\u1EE5 th\u1EC3.",
  inputSchema: { stage: external_exports.string().optional(), query: external_exports.string().optional(), limit: external_exports.number().int().optional().describe("M\u1EB7c \u0111\u1ECBnh 20") },
  annotations: { readOnlyHint: true }
}, async ({ stage = "active", query, limit = 20 }) => {
  let rows = await sel("clients", { order: { col: "updated_at", asc: false }, limit: 1e3 });
  if (stage === "active") rows = rows.filter((c) => ACTIVE.includes(c.stage));
  else if (stage !== "all") rows = rows.filter((c) => c.stage === stage);
  if (query) {
    const q = query.toLowerCase();
    rows = rows.filter((c) => [c.name, c.area, c.notes, c.contact, c.visa].join(" ").toLowerCase().includes(q));
  }
  return ok(rows.slice(0, limit).map((c) => ({ id: c.id, name: c.name, stage: STAGES[c.stage], need: c.need, area: c.area, budget: c.budget, move_in: c.move_in, people: c.people, visa: c.visa, next_action: c.next_action, next_action_at: c.next_action_at, src: c.src, lang: c.lang })), `${rows.length} kh\xE1ch`);
});
server.registerTool(
  "get_client",
  { title: "Chi ti\u1EBFt kh\xE1ch", description: "Th\xF4ng tin kh\xE1ch + c\xE1c trang \u0111\u1EC1 xu\u1EA5t \u0111\xE3 g\u1EEDi.", inputSchema: { id: external_exports.string() }, annotations: { readOnlyHint: true } },
  async ({ id }) => {
    const c = await one("clients", id);
    const props = await sel("proposals", { filters: [{ col: "client_id", op: "eq", value: id }] });
    return ok({ ...c, stage_label: STAGES[c.stage], proposals: props.map((p) => ({ title: p.title, link: `${APP_URL}/p/${p.slug}`, created_at: p.created_at, items: p.items.length })) });
  }
);
server.registerTool("save_client", {
  title: "Th\xEAm / s\u1EEDa kh\xE1ch",
  description: "Kh\xF4ng c\xF3 id \u2192 th\xEAm kh\xE1ch (c\u1EA7n name). C\xF3 id \u2192 c\u1EADp nh\u1EADt tr\u01B0\u1EDDng \u0111\u01B0\u1EE3c g\u1EEDi.",
  inputSchema: { id: external_exports.string().optional(), ...CLIENT_FIELDS }
}, async ({ id, ...f }) => {
  const v = clean(f);
  const brief = (c) => ({ id: c.id, name: c.name, stage: STAGES[c.stage], need: c.need, area: c.area, budget: c.budget, move_in: c.move_in, people: c.people, lang: c.lang, next_action: c.next_action, next_action_at: c.next_action_at });
  if (id) return ok(brief(await upd("clients", id, v)), "\u0110\xE3 c\u1EADp nh\u1EADt kh\xE1ch.");
  if (!v.name) throw new Error("C\u1EA7n name.");
  return ok(brief((await ins("clients", { need: "rent", stage: "new", next_action_at: today(), ...v }))[0]), "\u0110\xE3 th\xEAm kh\xE1ch.");
});
server.registerTool(
  "delete_client",
  { title: "Xo\xE1 kh\xE1ch", description: "Xo\xE1 h\u1EB3n kh\xE1ch. Kh\xF4ng kh\xF4i ph\u1EE5c \u0111\u01B0\u1EE3c. H\u1ECFi Long tr\u01B0\u1EDBc.", inputSchema: { id: external_exports.string() }, annotations: { destructiveHint: true } },
  async ({ id }) => {
    const c = await one("clients", id);
    await del("clients", id);
    return ok(`\u0110\xE3 xo\xE1 kh\xE1ch "${c.name}".`);
  }
);
var joinedAs = (c) => c.joined_as && c.joined_as.length ? c.joined_as : isJoined(c) ? ["me"] : [];
server.registerTool("list_channels", {
  title: "Nh\xF3m Facebook/Zalo \u0111\u1EC3 \u0111\u0103ng",
  description: `Danh s\xE1ch nh\xF3m \u0111\xE3 x\u1EBFp h\u1EA1ng (\u01B0u ti\xEAn \u2192 \u0111i\u1EC3m cao). filter: todo (\u0111\xE3 v\xE0o nh\xF3m v\xE0 ch\u01B0a \u0111\u0103ng h\xF4m nay, m\u1EB7c \u0111\u1ECBnh), rent (nh\xF3m nh\xE0), community (c\u1ED9ng \u0111\u1ED3ng Vi\u1EC7t), intl (ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i, \u0111\u0103ng ti\u1EBFng Anh), notjoined (ch\u01B0a \u0111\u01B0\u1EE3c duy\u1EC7t / c\u1EA7n tr\u1EA3 l\u1EDDi c\xE2u h\u1ECFi), all. category: l\u1ECDc th\xEAm theo lo\u1EA1i nh\xF3m (rent/community/intl). country: ${COUNTRIES.map(([k, n]) => `${k}=${n}`).join(", ")}. C\xF3 s\u1ED1 kh\xE1ch m\u1ED7i nh\xF3m mang l\u1EA1i (qua link ?src=).`,
  inputSchema: { filter: external_exports.enum(["todo", "rent", "community", "intl", "notjoined", "all"]).optional(), category: external_exports.enum(["rent", "community", "intl"]).optional(), country: external_exports.string().optional().describe("M\xE3 qu\u1ED1c gia, VD np, mm, ph, vn, intl"), query: external_exports.string().optional(), limit: external_exports.number().int().optional().describe("M\u1EB7c \u0111\u1ECBnh 15"), as: external_exports.enum(["me", "page"]).optional().describe("Ch\u1EC9 nh\xF3m danh t\xEDnh n\xE0y \u0111\xE3 v\xE0o (me = trang c\xE1 nh\xE2n, page = Trang Japan Home Support)"), full: external_exports.boolean().optional().describe("true = th\xEAm kind, posts_per_day, members, easy_post, pinned, src_code") },
  annotations: { readOnlyHint: true }
}, async ({ filter = "todo", category, country, query, limit = 15, as, full }) => {
  const [ch, logs, clients] = await Promise.all([sel("channels", { limit: 1e3 }), sel("post_log", { filters: [{ col: "created_at", op: "gte", value: today() + "T00:00:00+09:00" }] }), sel("clients", { select: "id,src", limit: 1e3 })]);
  const posted = new Set(logs.filter((l) => l.channel_id).map((l) => l.channel_id));
  let rows = rankChannels(ch);
  if (country) rows = rows.filter((c) => (c.country || "vn") === country);
  if (category) rows = rows.filter((c) => chCat(c) === category);
  if (filter === "todo") rows = rows.filter((c) => isJoined(c) && !posted.has(c.id));
  else if (filter === "notjoined") rows = rows.filter((c) => !isJoined(c));
  else if (filter === "intl") rows = rows.filter((c) => chCat(c) === "intl" || c.lang === "en");
  else if (filter !== "all") rows = rows.filter((c) => chCat(c) === filter);
  if (query) {
    const q = query.toLowerCase();
    rows = rows.filter((c) => (c.name + " " + (c.note || "")).toLowerCase().includes(q));
  }
  if (as) rows = rows.filter((c) => joinedAs(c).includes(as));
  return ok({ posted_today: posted.size, daily_limit: DAILY_GROUP_LIMIT, total: rows.length, channels: rows.slice(0, limit).map((c) => ({
    id: c.id,
    name: c.name,
    url: c.url,
    category: CAT_NAME[chCat(c)],
    country: COUNTRY_NAME[c.country || "vn"] || c.country,
    member_status: c.member_status || "joined",
    joined_as: joinedAs(c),
    post_lang: c.lang || "vi",
    score: chScore(c),
    limits_ads: !!c.rules_limit_ads || void 0,
    share_blocked: !!c.share_blocked || void 0,
    posted_today: posted.has(c.id),
    leads: clients.filter((x) => x.src === chSrc(c)).length || void 0,
    ...full ? { kind: c.kind, posts_per_day: Math.round(perDay(c)), members: c.members, easy_post: easyPost(c), pinned: !!c.pinned, src_code: chSrc(c) } : {}
  })) });
});
server.registerTool("save_channel", {
  title: "Th\xEAm / s\u1EEDa nh\xF3m",
  description: "Kh\xF4ng c\xF3 id \u2192 th\xEAm nh\xF3m (c\u1EA7n url ho\u1EB7c name). C\xF3 id \u2192 c\u1EADp nh\u1EADt.",
  inputSchema: { id: external_exports.string().optional(), name: external_exports.string().optional(), url: external_exports.string().optional(), kind: external_exports.enum(["fb_group", "zalo_group", "other"]).optional(), category: external_exports.enum(["rent", "community", "intl"]).optional(), lang: external_exports.enum(["vi", "en"]).optional().describe("Ng\xF4n ng\u1EEF b\xE0i \u0111\u0103ng cho nh\xF3m"), country: external_exports.string().optional().describe("M\xE3 qu\u1ED1c gia: " + COUNTRIES.map(([k]) => k).join("/")), member_status: external_exports.enum(["joined", "pending", "questions", "none"]).optional(), joined_as: external_exports.array(external_exports.enum(["me", "page"])).optional().describe("Danh t\xEDnh Facebook \u0111\xE3 v\xE0o nh\xF3m: me = trang c\xE1 nh\xE2n, page = Trang Japan Home Support"), note: external_exports.string().optional(), pinned: external_exports.boolean().optional(), members: external_exports.number().int().optional(), posts_month: external_exports.number().int().optional(), rules_limit_ads: external_exports.boolean().optional(), share_blocked: external_exports.boolean().optional().describe("true = nh\xF3m ch\u1EB7n chia s\u1EBB b\xE0i t\u1EEB Page") }
}, async ({ id, ...f }) => {
  const v = clean(f);
  const brief = (c) => ({ id: c.id, name: c.name, url: c.url, category: c.category, member_status: c.member_status, joined_as: c.joined_as, lang: c.lang, country: c.country });
  if (id) return ok(brief(await upd("channels", id, v)), "\u0110\xE3 c\u1EADp nh\u1EADt nh\xF3m.");
  if (!v.name) {
    const slug = (v.url || "").match(/groups\/([^/?#]+)/)?.[1];
    if (!slug) throw new Error("C\u1EA7n name ho\u1EB7c url nh\xF3m.");
    v.name = `Nh\xF3m ${slug}`;
  }
  return ok(brief((await ins("channels", { kind: "fb_group", category: "rent", pinned: true, ...v }))[0]), "\u0110\xE3 th\xEAm nh\xF3m.");
});
server.registerTool(
  "delete_channel",
  { title: "Xo\xE1 nh\xF3m", description: "B\u1ECF nh\xF3m kh\u1ECFi danh s\xE1ch.", inputSchema: { id: external_exports.string() }, annotations: { destructiveHint: true } },
  async ({ id }) => {
    await del("channels", id);
    return ok("\u0110\xE3 xo\xE1 nh\xF3m.");
  }
);
server.registerTool("mark_posted", {
  title: "\u0110\xE1nh d\u1EA5u \u0111\xE3 \u0111\u0103ng",
  description: `Ghi nh\u1EADt k\xFD sau khi Long \u0111\xE3 \u0111\u0103ng. platform: ${PLATFORMS.map((p) => p.key).join(", ")}, ho\u1EB7c fb_group/zalo_group k\xE8m channel_id.`,
  inputSchema: { platform: external_exports.string(), channel_id: external_exports.string().optional(), property_id: external_exports.string().optional(), post_url: external_exports.string().optional().describe("Link b\xE0i v\u1EEBa \u0111\u0103ng"), lang: external_exports.enum(["vi", "en", "ja"]).optional().describe("Ng\xF4n ng\u1EEF b\xE0i \u0111\u0103ng") }
}, async ({ platform, channel_id, property_id, post_url, lang }) => ok((await ins("post_log", clean({ platform, channel_id, property_id, post_url, lang })))[0], "\u0110\xE3 ghi nh\u1EADt k\xFD \u0111\u0103ng."));
server.registerTool("post_texts", {
  title: "T\u1EA1o b\xE0i \u0111\u0103ng cho m\u1ECDi n\u1EC1n t\u1EA3ng",
  description: `T\u1EEB m\u1ED9t c\u0103n (property_id), n\u1ED9i dung t\u1EF1 vi\u1EBFt (free_text) ho\u1EB7c b\xE0i ki\u1EBFn th\u1EE9c c\xF3 s\u1EB5n (idea) \u2192 b\xE0i cho t\u1EEBng n\u1EC1n t\u1EA3ng, link \u0111\xE3 g\u1EAFn m\xE3 ngu\u1ED3n ?src=, k\xE8m link m\u1EDF trang \u0111\u0103ng. lang: "en" (M\u1EB6C \u0110\u1ECANH, kh\xE1ch n\u01B0\u1EDBc ngo\xE0i: m\u1ECDi n\u1EC1n t\u1EA3ng + m\u1ECDi nh\xF3m k\u1EC3 c\u1EA3 nh\xF3m Vi\u1EC7t \u0111\u1EC1u ti\u1EBFng Anh; b\xE0i Page/Instagram/TikTok kh\xF4ng c\xF3 link) ho\u1EB7c "vi" (b\xE0i ti\u1EBFng Vi\u1EC7t c\u0169; nh\xF3m n\u01B0\u1EDBc ngo\xE0i v\u1EABn ti\u1EBFng Anh). Ch\u1EC9 \u0111\u0103ng c\u0103n Kanto. channel_ids: th\xEAm b\xE0i ri\xEAng cho t\u1EEBng nh\xF3m (m\u1ED7i nh\xF3m c\xE2u m\u1EDF \u0111\u1EA7u kh\xE1c + m\xE3 ngu\u1ED3n ri\xEAng). style (b\xE0i nh\xF3m theo c\u0103n): ${GROUP_STYLES.map((g) => `${g.id}=${g.name}`).join(", ")}. idea: ${POST_IDEAS.map((x) => `${x.id}=${x.title}`).join(", ")}.`,
  inputSchema: {
    property_id: external_exports.string().optional(),
    free_text: external_exports.string().optional(),
    idea: external_exports.enum(POST_IDEAS.map((x) => x.id)).optional(),
    style: external_exports.enum(GROUP_STYLES.map((g) => g.id)).optional(),
    link: external_exports.string().optional().describe("Link k\xE8m b\xE0i t\u1EF1 vi\u1EBFt (m\u1EB7c \u0111\u1ECBnh baryuu.com)"),
    platforms: external_exports.array(external_exports.string()).optional(),
    channel_ids: external_exports.array(external_exports.string()).optional(),
    lang: external_exports.enum(["en", "vi"]).optional().describe("Ng\xF4n ng\u1EEF b\xE0i: en (m\u1EB7c \u0111\u1ECBnh) | vi")
  },
  annotations: { readOnlyHint: true }
}, async ({ property_id, free_text, idea, style = "simple", link, platforms, channel_ids = [], lang = "en" }) => {
  const ideaOnly = !!idea && !free_text;
  if (ideaOnly) free_text = ideaText(idea, lang);
  if (!property_id && !free_text) throw new Error("C\u1EA7n property_id, free_text ho\u1EB7c idea.");
  const p = property_id ? await one("properties", property_id) : null;
  const warns = p ? [
    isStale(p) && `\u26A0 C\u0103n n\xE0y x\xE1c nh\u1EADn ${ageDays(p)} ng\xE0y tr\u01B0\u1EDBc: g\u1ECDi \u7BA1\u7406\u4F1A\u793E ki\u1EC3m tra c\xF2n tr\u1ED1ng tr\u01B0\u1EDBc khi \u0111\u0103ng (\u304A\u3068\u308A\u5E83\u544A).`,
    !p.available && "\u26A0 C\u0103n \u0111\xE3 H\u1EBFt: kh\xF4ng n\xEAn \u0111\u0103ng.",
    !p.ad_allowed && "\u26D4 C\u0103n n\xE0y ch\u01B0a t\xEDch \u5E83\u544A\u8EE2\u8F09\u53EF (\u0111\u01B0\u1EE3c ph\xE9p qu\u1EA3ng c\xE1o): kh\xF4ng \u0111\u0103ng c\xF4ng khai khi ch\u01B0a \u0111\u01B0\u1EE3c \u7BA1\u7406\u4F1A\u793E cho ph\xE9p.",
    !isKanto2(p) && "\u26D4 C\u0103n ngo\xE0i Kanto ho\u1EB7c ch\u01B0a r\xF5 khu v\u1EF1c: t\u1EEB 11/12 ch\u1EC9 \u0111\u0103ng c\u0103n \u1EDF Tokyo, Saitama, Chiba, Kanagawa."
  ].filter(Boolean) : [];
  const warn = warns.join(" ");
  const text = (key, v = 0) => p ? propText(p, key, v, lang) : freeText(free_text, key, link, v, lang);
  const list = PLATFORMS.filter((pl) => !platforms || platforms.includes(pl.key)).map((pl) => {
    const t = withSrc(text(pl.key), PL_SRC[pl.key]);
    return { platform: pl.key, name: pl.name, chars: t.length, limit: pl.limit, open_url: pl.open(t, { title: p ? propTitle(p) : "" }), hint: pl.hint, text: t };
  });
  const groups = [];
  for (const [i, id] of channel_ids.entries()) {
    const c = await one("channels", id);
    const en = lang === "en" || groupKey(c) === "group_en";
    const gt = p ? groupPost(p, style, en ? "en" : "vi", i) : freeText(ideaOnly || en && idea ? ideaText(idea, en ? "en" : "vi") : free_text, en ? "group_en" : "group", link, i, en ? "en" : "vi");
    groups.push({ channel_id: c.id, name: c.name, url: c.url, joined: isJoined(c), post_lang: en ? "en" : "vi", text: withSrc(gt, chSrc(c)) });
  }
  return ok({ warning: warn || void 0, page_url: PAGE_URL, own_group_url: GROUP_URL, platforms: list, groups });
});
server.registerTool("property_message", {
  title: "Tin nh\u1EAFn v\u1EC1 m\u1ED9t c\u0103n",
  description: "type: zalo (g\u1EEDi kh\xE1ch, c\xF3 t\xEAn kh\xE1ch), ja (h\u1ECFi \u7BA1\u7406\u4F1A\u793E c\xF2n tr\u1ED1ng + nh\u1EADn ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i), fb (b\xE0i Facebook).",
  inputSchema: { property_id: external_exports.string(), type: external_exports.enum(["zalo", "ja", "fb"]), client_name: external_exports.string().optional() },
  annotations: { readOnlyHint: true }
}, async ({ property_id, type, client_name }) => ok(contentFor(await one("properties", property_id), type, client_name || "b\u1EA1n")));
server.registerTool(
  "list_card_templates",
  { title: "M\u1EABu \u1EA3nh th\u1EBB", description: "C\xE1c m\u1EABu \u1EA3nh th\u1EBB c\xF3 logo Japan Home Support.", inputSchema: {}, annotations: { readOnlyHint: true } },
  async () => ok(CARD_TEMPLATES.map(({ id, name, desc, w, h }) => ({ id, name, desc, size: `${w}\xD7${h}` })))
);
server.registerTool("render_card", {
  title: "Xu\u1EA5t \u1EA3nh th\u1EBB PNG",
  description: "T\u1EA1o \u1EA3nh th\u1EBB PNG cho m\u1ED9t c\u0103n (t\u1EF1 l\u1EA5y \u1EA3nh, s\u01A1 \u0111\u1ED3 \u9593\u53D6\u308A, gi\xE1, \u793C\u6577, \u0111i\u1EC3m n\u1ED5i b\u1EADt, QR Messenger). template: id m\u1EABu ho\u1EB7c 'all'. Tr\u1EA3 v\u1EC1 \u0111\u01B0\u1EDDng d\u1EABn file tr\xEAn m\xE1y. include_image=true \u0111\u1EC3 xem \u1EA3nh ngay.",
  inputSchema: {
    property_id: external_exports.string(),
    template: external_exports.string().optional(),
    out_dir: external_exports.string().optional(),
    include_image: external_exports.boolean().optional(),
    lang: external_exports.enum(["vi", "en"]).optional().describe("en = b\u1EA3n ti\u1EBFng Anh cho nh\xF3m ng\u01B0\u1EDDi n\u01B0\u1EDBc ngo\xE0i (ch\u1EEF s\u1EEDa ri\xEAng l\u01B0u \u1EDF card_text._en, s\u1EEDa b\u1EB1ng save_property card_text: {_en: {...}})")
  }
}, async ({ property_id, template = "ivory", out_dir, include_image, lang = "en" }) => {
  const p = await one("properties", property_id);
  const ids = template === "all" ? CARD_TEMPLATES.map((t) => t.id) : [template];
  if (!ids.every((id) => CARD_TEMPLATES.some((t) => t.id === id))) throw new Error(`M\u1EABu kh\xF4ng c\xF3. Ch\u1ECDn: ${CARD_TEMPLATES.map((t) => t.id).join(", ")}, all`);
  const out = [];
  for (const id of ids) out.push(await renderCardPng(p, id, out_dir || OUT_DIR, lang));
  const content = [{ type: "text", text: JSON.stringify({ files: out.map((o) => ({ png: o.png, size: `${o.width}\xD7${o.height}` })), warning: isStale(p) ? "C\u0103n c\u1EA7n x\xE1c nh\u1EADn l\u1EA1i tr\u01B0\u1EDBc khi \u0111\u0103ng." : void 0 }, null, 2) }];
  if (include_image) for (const o of out.slice(0, 3)) content.push({ type: "image", data: readFileSync3(o.png).toString("base64"), mimeType: "image/png" });
  return { content };
});
server.registerTool("create_proposal", {
  title: "T\u1EA1o trang \u0111\u1EC1 xu\u1EA5t nh\xE0 cho kh\xE1ch",
  description: "T\u1EA1o trang app.baryuu.com/p/\u2026 g\u1ED3m c\xE1c c\u0103n \u0111\xE3 ch\u1ECDn (kh\xE1ch m\u1EDF trang ho\u1EB7c b\u1EA5m 'Mu\u1ED1n \u0111i xem' s\u1EBD t\u1EF1 c\u1EADp nh\u1EADt b\u01B0\u1EDBc). Ch\u1EC9 chuy\u1EC3n sang '\u0110\xE3 g\u1EEDi nh\xE0' ngay n\u1EBFu mark_sent=true.",
  inputSchema: { client_id: external_exports.string(), property_ids: external_exports.array(external_exports.string()).min(1), notes: external_exports.record(external_exports.string()).optional().describe("Ghi ch\xFA theo property_id"), title: external_exports.string().optional(), message: external_exports.string().optional(), lang: external_exports.enum(["vi", "en", "ja"]).optional(), mark_sent: external_exports.boolean().optional().describe("true = chuy\u1EC3n kh\xE1ch t\u1EEB M\u1EDBi sang \u0110\xE3 g\u1EEDi nh\xE0 ngay (m\u1EB7c \u0111\u1ECBnh false: ch\u1EC9 chuy\u1EC3n khi kh\xE1ch m\u1EDF trang l\u1EA7n \u0111\u1EA7u)") }
}, async ({ client_id, property_ids, notes = {}, title, message, lang, mark_sent = false }) => {
  const c = await one("clients", client_id);
  const L = lang || c.lang || "vi";
  const row = {
    client_id,
    lang: L,
    items: property_ids.map((id) => ({ property_id: id, note: notes[id] || "" })),
    title: title || (L === "ja" ? `${c.name}\u69D8\u3078\u306E\u3054\u63D0\u6848` : L === "en" ? `Homes for ${c.name}` : `Nh\xE0 \u0111\u1EC1 xu\u1EA5t cho ${c.name}`),
    message: message || (L === "en" ? `Hi ${c.name}, here are the homes I picked for you. Tap "I'd like to view" on any you like.` : L === "ja" ? `${c.name}\u69D8\u3001\u3054\u5E0C\u671B\u306B\u5408\u3046\u7269\u4EF6\u3092\u307E\u3068\u3081\u307E\u3057\u305F\u3002` : `Ch\xE0o ${c.name}, \u0111\xE2y l\xE0 c\xE1c c\u0103n m\xECnh ch\u1ECDn theo \u0111i\u1EC1u ki\u1EC7n c\u1EE7a b\u1EA1n. C\u0103n n\xE0o b\u1EA1n th\xEDch th\xEC b\u1EA5m "Mu\u1ED1n \u0111i xem" nh\xE9.`)
  };
  const [pz] = await ins("proposals", row);
  if (mark_sent && c.stage === "new") await upd("clients", client_id, { stage: "proposed" });
  return ok({ link: `${APP_URL}/p/${pz.slug}`, proposal_id: pz.id }, "\u0110\xE3 t\u1EA1o trang \u0111\u1EC1 xu\u1EA5t. G\u1EEDi link cho kh\xE1ch qua Messenger/Zalo.");
});
server.registerTool(
  "list_message_templates",
  { title: "M\u1EABu tin nh\u1EAFn", description: "C\xE1c m\u1EABu tin nh\u1EAFn (Vi\u1EC7t/Nh\u1EADt/Anh).", inputSchema: { lang: external_exports.string().optional() }, annotations: { readOnlyHint: true } },
  async ({ lang }) => ok((await sel("templates", { order: { col: "sort", asc: true } })).filter((t) => !lang || t.lang === lang))
);
server.registerTool("save_message_template", {
  title: "Th\xEAm / s\u1EEDa m\u1EABu tin",
  description: "Kh\xF4ng c\xF3 id \u2192 th\xEAm m\u1EDBi.",
  inputSchema: { id: external_exports.string().optional(), title: external_exports.string().optional(), lang: external_exports.enum(["vi", "ja", "en"]).optional(), body: external_exports.string().optional(), sort: external_exports.number().int().optional() }
}, async ({ id, ...f }) => {
  const v = clean(f);
  return id ? ok(await upd("templates", id, v), "\u0110\xE3 c\u1EADp nh\u1EADt m\u1EABu.") : ok((await ins("templates", { lang: "vi", ...v }))[0], "\u0110\xE3 th\xEAm m\u1EABu.");
});
server.registerTool(
  "delete_message_template",
  { title: "Xo\xE1 m\u1EABu tin", description: "Xo\xE1 m\u1EABu tin.", inputSchema: { id: external_exports.string() }, annotations: { destructiveHint: true } },
  async ({ id }) => {
    await del("templates", id);
    return ok("\u0110\xE3 xo\xE1 m\u1EABu.");
  }
);
var LEAD_IN = external_exports.object({
  kind: external_exports.enum(LEAD_KINDS.map(([k]) => k)).optional().describe("rent=thu\xEA nh\xE0 (nh\xE0 th\u01B0\u1EDDng / nh\xE0 Leo), buy=mua nh\xE0, other=kh\xE1c. Kh\xF4ng l\u01B0u share/ktx/stay. B\u1ECF tr\u1ED1ng \u2192 t\u1EF1 \u0111o\xE1n t\u1EEB n\u1ED9i dung"),
  source: external_exports.enum(["post", "comment"]).describe("post = ng\u01B0\u1EDDi t\u1EF1 \u0111\u0103ng b\xE0i t\xECm nh\xE0; comment = ng\u01B0\u1EDDi comment h\u1ECFi t\xECm nh\xE0 d\u01B0\u1EDBi b\xE0i ng\u01B0\u1EDDi kh\xE1c"),
  name: external_exports.string().optional().describe("T\xEAn hi\u1EC3n th\u1ECB tr\xEAn Facebook"),
  profile_url: external_exports.string().optional(),
  post_url: external_exports.string().optional(),
  comment_url: external_exports.string().optional().describe("Link t\u1EDBi ch\xEDnh comment (c\xF3 comment_id) khi source=comment"),
  channel_id: external_exports.string().optional().describe("id nh\xF3m trong b\u1EA3ng channels"),
  group_name: external_exports.string().optional(),
  content: external_exports.string().describe("N\u1ED9i dung g\u1ED1c (nguy\xEAn v\u0103n, t\u1ED1i \u0111a ~1500 ch\u1EEF)"),
  area: external_exports.string().optional(),
  budget: external_exports.string().optional().describe("VD '5\u20136 man', '60.000\u5186'"),
  people: external_exports.number().int().optional(),
  move_in: external_exports.string().optional().describe("VD '\u0111\u1EA7u th\xE1ng 1', '2027-01-10'"),
  need: external_exports.string().optional().describe("T\xF3m t\u1EAFt nhu c\u1EA7u 1 d\xF2ng"),
  lang: external_exports.enum(["vi", "en", "ja"]).optional(),
  via: external_exports.enum(["feed", "notif", "own"]).optional().describe("feed = \u0111\u1ECDc b\u1EA3ng tin nh\xF3m (m\u1EB7c \u0111\u1ECBnh), notif = t\u1EEB trang Th\xF4ng b\xE1o (b\xE0i m\u1EDBi trong nh\xF3m), own = comment d\u01B0\u1EDBi b\xE0i c\u1EE7a ch\xEDnh Long"),
  posted_at: external_exports.string().optional().describe("Th\u1EDDi \u0111i\u1EC3m \u0111\u0103ng (ISO 8601, gi\u1EDD Nh\u1EADt +09:00). Facebook ch\u1EC9 ghi '3 gi\u1EDD' th\xEC t\u1EF1 quy \u0111\u1ED5i")
});
server.registerTool("fb_scan_plan", {
  title: "Nh\xF3m n\xEAn \u0111\u1ECDc \u0111\u1EC3 t\xECm kh\xE1ch",
  description: "Danh s\xE1ch nh\xF3m Facebook (\u0111\xE3 v\xE0o nh\xF3m) x\u1EBFp theo l\xE2u ch\u01B0a \u0111\u1ECDc nh\u1EA5t, k\xE8m s\u1ED1 ng\u01B0\u1EDDi t\xECm nh\xE0 \u0111\xE3 th\u1EA5y \u1EDF m\u1ED7i nh\xF3m. D\xF9ng \u0111\u1EA7u m\u1ED7i l\u01B0\u1EE3t t\xECm kh\xE1ch.",
  inputSchema: { limit: external_exports.number().int().optional(), country: external_exports.string().optional(), as: external_exports.enum(["me", "page"]).optional().describe("Ch\u1EC9 nh\xF3m danh t\xEDnh n\xE0y \u0111\xE3 v\xE0o: me = trang c\xE1 nh\xE2n, page = Trang Japan Home Support (\u0111\xFAng v\u1EDBi danh t\xEDnh Facebook \u0111ang m\u1EDF)") },
  annotations: { readOnlyHint: true }
}, async ({ limit = 5, country, as }) => {
  const [ch, leads] = await Promise.all([sel("channels", { limit: 1e3 }), sel("fb_leads", { select: "channel_id", limit: 1e3 })]);
  let rows = rankChannels(ch).filter((c) => c.kind === "fb_group" && isJoined(c) && c.url);
  if (country) rows = rows.filter((c) => (c.country || "vn") === country);
  const n = (id) => leads.filter((l) => l.channel_id === id).length;
  const rentFirst = (c) => chCat(c) === "rent" ? 0 : 1;
  if (as) rows = rows.filter((c) => joinedAs(c).includes(as));
  rows.sort((a, b) => rentFirst(a) - rentFirst(b) || String(a.fb_scanned_at || "").localeCompare(String(b.fb_scanned_at || "")) || n(b.id) - n(a.id) || chScore(b) - chScore(a));
  return ok(
    rows.slice(0, limit).map((c) => ({ id: c.id, name: c.name, url: c.url, category: CAT_NAME[chCat(c)], country: c.country || "vn", lang: c.lang || "vi", last_scanned: c.fb_scanned_at || "ch\u01B0a \u0111\u1ECDc l\u1EA7n n\xE0o", leads_found: n(c.id), posts_per_day: Math.round(perDay(c)) })),
    "\u0110\u1ECDc nh\xF3m theo th\u1EE9 t\u1EF1 n\xE0y. \u0110\u1ECDc xong m\u1ED7i nh\xF3m g\u1ECDi mark_group_scanned."
  );
});
server.registerTool("mark_group_scanned", {
  title: "\u0110\xE1nh d\u1EA5u \u0111\xE3 \u0111\u1ECDc nh\xF3m",
  description: "Ghi l\u1EA1i l\xFAc v\u1EEBa \u0111\u1ECDc nh\xF3m \u0111\u1EC3 l\u01B0\u1EE3t sau \u01B0u ti\xEAn nh\xF3m kh\xE1c.",
  inputSchema: { channel_id: external_exports.string() }
}, async ({ channel_id }) => {
  await upd("channels", channel_id, { fb_scanned_at: (/* @__PURE__ */ new Date()).toISOString() });
  return ok("\u0110\xE3 ghi.");
});
server.registerTool("save_fb_leads", {
  title: "L\u01B0u ng\u01B0\u1EDDi \u0111ang t\xECm nh\xE0 (Facebook)",
  description: "L\u01B0u nhi\u1EC1u ng\u01B0\u1EDDi t\xECm nh\xE0 c\xF9ng l\xFAc v\xE0o BDS Tools (tab T\xECm kh\xE1ch). T\u1EF1 b\u1ECF ng\u01B0\u1EDDi \u0111\xE3 c\xF3 (theo link b\xE0i / comment), t\u1EF1 so\u1EA1n tin nh\u1EAFn m\u1EDF \u0111\u1EA7u theo lo\u1EA1i v\xE0 n\u1ED9i dung. Tr\u1EA3 v\u1EC1 s\u1ED1 ng\u01B0\u1EDDi m\u1EDBi. Kh\xF4ng nh\u1EAFn tin g\xEC c\u1EA3.",
  inputSchema: { leads: external_exports.array(LEAD_IN).min(1).max(60) }
}, async ({ leads }) => {
  const unwanted = [];
  const kept = leads.filter((l) => {
    const k = kindOf(l.content);
    if (UNWANTED_KINDS.has(k)) {
      unwanted.push({ name: l.name, kind: k });
      return false;
    }
    return true;
  });
  const rows = kept.map((l) => {
    const r = clean({ ...l, kind: l.kind || guessKind(l.content), profile_url: normFbUrl(l.profile_url) || void 0, post_url: normFbUrl(l.post_url) || void 0, comment_url: normFbUrl(l.comment_url) || void 0, content: String(l.content || "").slice(0, 3e3) });
    if (r.people !== void 0 && !(r.people >= 1 && r.people <= 20)) delete r.people;
    if (r.posted_at && Number.isNaN(Date.parse(r.posted_at))) delete r.posted_at;
    const uid = fbUid(r.profile_url);
    return { ...r, ...uid ? { fb_uid: uid } : {}, dedupe_key: leadKey(r), opener: openerFor(r) };
  });
  const uniq = [...new Map(rows.map((r) => [r.dedupe_key, r])).values()].filter((r, i, a) => !r.fb_uid || a.findIndex((x) => x.fb_uid === r.fb_uid) === i);
  const have = /* @__PURE__ */ new Set(), haveUid = /* @__PURE__ */ new Set();
  for (let i = 0; i < uniq.length; i += 50) {
    const part = uniq.slice(i, i + 50);
    (await sel("fb_leads", { select: "dedupe_key", filters: [{ col: "dedupe_key", op: "in", value: part.map((r) => r.dedupe_key) }], limit: 100 })).forEach((r) => have.add(r.dedupe_key));
    const uids = part.map((r) => r.fb_uid).filter(Boolean);
    if (uids.length) (await sel("fb_leads", { select: "fb_uid", filters: [{ col: "fb_uid", op: "in", value: uids }, { col: "found_at", op: "gte", value: new Date(Date.now() - 14 * 864e5).toISOString() }], limit: 100 })).forEach((r) => haveUid.add(r.fb_uid));
  }
  const fresh = uniq.filter((r) => !have.has(r.dedupe_key) && !(r.fb_uid && haveUid.has(r.fb_uid)));
  const saved = fresh.length ? await ins("fb_leads", fresh) : [];
  return ok(
    { new: saved.length, skipped_duplicates: rows.length - saved.length, skipped_unwanted: unwanted.length, saved: saved.map((r) => ({ id: r.id, name: r.name, kind: LEAD_KIND[r.kind], area: r.area })) },
    saved.length ? `\u0110\xE3 l\u01B0u ${saved.length} ng\u01B0\u1EDDi m\u1EDBi. Long xem \u1EDF app.baryuu.com \u2192 tab T\xECm kh\xE1ch.` : "Kh\xF4ng c\xF3 ng\u01B0\u1EDDi m\u1EDBi (\u0111\xE3 c\xF3 h\u1EBFt ho\u1EB7c kh\xF4ng \u0111\xFAng lo\u1EA1i nh\xE0)."
  );
});
server.registerTool("list_fb_leads", {
  title: "Ng\u01B0\u1EDDi t\xECm nh\xE0 tr\xEAn Facebook",
  description: "status: new (m\u1EB7c \u0111\u1ECBnh), messaged, replied, unfit, converted, all. kind: rent/buy/other.",
  inputSchema: { status: external_exports.string().optional(), kind: external_exports.string().optional(), days: external_exports.number().int().optional().describe("Ch\u1EC9 ng\u01B0\u1EDDi t\xECm th\u1EA5y trong N ng\xE0y g\u1EA7n \u0111\xE2y"), limit: external_exports.number().int().optional().describe("M\u1EB7c \u0111\u1ECBnh 20"), full: external_exports.boolean().optional().describe("true = n\u1ED9i dung g\u1ED1c \u0111\u1EA7y \u0111\u1EE7 (m\u1EB7c \u0111\u1ECBnh c\u1EAFt 300 ch\u1EEF)") },
  annotations: { readOnlyHint: true }
}, async ({ status = "new", kind, days, limit = 20, full }) => {
  const filters = [];
  if (status !== "all") filters.push({ col: "status", op: "eq", value: status });
  if (kind) filters.push({ col: "kind", op: "eq", value: kind });
  if (days) filters.push({ col: "found_at", op: "gte", value: new Date(Date.now() - days * 864e5).toISOString() });
  const rows = await sel("fb_leads", { filters, order: { col: "found_at", asc: false }, limit });
  return ok(rows.map((l) => ({ id: l.id, name: l.name, kind: LEAD_KIND[l.kind], status: LEAD_STATUS[l.status], via: LEAD_VIA[l.via], group: l.group_name, area: l.area, budget: l.budget, people: l.people, move_in: l.move_in, posted_at: l.posted_at, found_at: l.found_at, profile_url: l.profile_url, post_url: l.comment_url || l.post_url, messenger: messengerUrl(l.profile_url), opener: l.opener, comment: commentFor(l), content: full || String(l.content || "").length <= 300 ? l.content : String(l.content).slice(0, 300) + "\u2026" })), `${rows.length} ng\u01B0\u1EDDi`);
});
server.registerTool("update_fb_lead", {
  title: "C\u1EADp nh\u1EADt ng\u01B0\u1EDDi t\xECm nh\xE0",
  description: "\u0110\u1ED5i tr\u1EA1ng th\xE1i (new/messaged/replied/unfit/converted), lo\u1EA1i, ghi ch\xFA, tin nh\u1EAFn m\u1EDF \u0111\u1EA7u.",
  inputSchema: { id: external_exports.string(), status: external_exports.enum(["new", "messaged", "replied", "unfit", "converted"]).optional(), kind: external_exports.enum(LEAD_KINDS.map(([k]) => k)).optional(), notes: external_exports.string().optional(), opener: external_exports.string().optional(), client_id: external_exports.string().optional() }
}, async ({ id, ...f }) => {
  const v = clean(f);
  if (v.status) v.status_at = (/* @__PURE__ */ new Date()).toISOString();
  const r = await upd("fb_leads", id, v);
  return ok({ id: r.id, name: r.name, status: LEAD_STATUS[r.status], kind: LEAD_KIND[r.kind], client_id: r.client_id }, "\u0110\xE3 c\u1EADp nh\u1EADt.");
});
function parseBudgetYen(b) {
  if (b == null || b === "") return null;
  if (typeof b === "number") return b > 0 && b < 1e3 ? Math.round(b * 1e4) : Math.round(b);
  const s = String(b).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/(\d{1,3})[.,](\d{3})(?=\s*(?:円|yen|¥|$))/gi, "$1$2").replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2").replace(/,/g, "");
  const nums = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (!nums.length) return null;
  const v = Math.max(...nums);
  return /man|万|vạn|van/i.test(s) || v < 1e3 ? Math.round(v * 1e4) : Math.round(v);
}
var MATCH_CRITERIA_SCHEMA = {
  max_rent_total: external_exports.number().optional().describe("Tr\u1EA7n ti\u1EC1n th\xE1ng t\u1ED1i \u0111a g\u1ED3m qu\u1EA3n l\xFD (\u0111\u01A1n v\u1ECB y\xEAn, VD 100000; n\u1EBFu nh\u1EADp <1000 t\u1EF1 hi\u1EC3u l\xE0 man)"),
  min_size_m2: external_exports.number().optional().describe("Di\u1EC7n t\xEDch t\u1ED1i thi\u1EC3u (\u33A1), VD 50"),
  preferred_stations: external_exports.array(external_exports.string()).optional().describe("Danh s\xE1ch t\xEAn ga \u01B0u ti\xEAn (b\u1ECF ch\u1EEF \u99C5 ho\u1EB7c gi\u1EEF \u0111\u1EC1u \u0111\u01B0\u1EE3c)"),
  work_station: external_exports.string().optional().describe("Ga n\u01A1i l\xE0m vi\u1EC7c / tr\u01B0\u1EDDng h\u1ECDc c\u1EE7a kh\xE1ch (VD \u65B0\u5BBF, \u6C60\u888B, \u6771\u4EAC) \u0111\u1EC3 t\xEDnh t\u1ED5ng ph\xFAt \u0111i b\u1ED9 + t\xE0u"),
  max_commute_min: external_exports.number().optional().describe("T\u1ED5ng th\u1EDDi gian \u0111i l\xE0m m\u1EE5c ti\xEAu (ph\xFAt, m\u1EB7c \u0111\u1ECBnh 45 n\u1EBFu c\xF3 work_station)"),
  max_walk_min: external_exports.number().optional().describe("S\u1ED1 ph\xFAt \u0111i b\u1ED9 t\u1ED1i \u0111a \u0111\u1EC3 \u0111\u1EA1t \u0111i\u1EC3m v\u1ECB tr\xED t\u1ED1i \u0111a"),
  pet_cat_required: external_exports.boolean().optional().describe("B\u1EAFt bu\u1ED9c nu\xF4i \u0111\u01B0\u1EE3c m\xE8o (lo\u1EA1i c\u0103n ch\u1EC9 ch\xF3 nh\u1ECF)"),
  pet_required: external_exports.boolean().optional().describe("B\u1EAFt bu\u1ED9c nu\xF4i \u0111\u01B0\u1EE3c th\xFA c\u01B0ng"),
  occupants: external_exports.number().int().optional().describe("S\u1ED1 ng\u01B0\u1EDDi \u1EDF (\u22652 s\u1EBD lo\u1EA1i c\u0103n \u5358\u8EAB\u8005\u9650\u5B9A)"),
  ad_only: external_exports.boolean().optional().describe("Ch\u1EC9 gi\u1EEF c\u0103n c\xF3 AD (m\u1EB7c \u0111\u1ECBnh true)"),
  exclude_foreigner_ng: external_exports.boolean().optional().describe("Lo\u1EA1i c\u0103n ghi \u5916\u56FD\u4EBA\u4E0D\u53EF (m\u1EB7c \u0111\u1ECBnh true)"),
  exclude_occupied: external_exports.boolean().optional().describe("Lo\u1EA1i c\u0103n \u73FE\u6CC1: \u5C45\u4F4F\u4E2D (m\u1EB7c \u0111\u1ECBnh false \u2014 \u0111\u1EC3 d\u1EF1 ph\xF2ng/c\u1EA3nh b\xE1o)"),
  client_lang: external_exports.enum(["vi", "en", "ja"]).optional(),
  top_n: external_exports.number().int().min(1).max(20).optional()
};
async function resolveMatchCriteria(client_id, f) {
  let clientInfo = null;
  const criteria = { ...f };
  if (client_id) {
    clientInfo = await one("clients", client_id);
    if (criteria.max_rent_total == null && clientInfo.budget) criteria.max_rent_total = parseBudgetYen(clientInfo.budget);
    if (!criteria.preferred_stations?.length && clientInfo.area) criteria.preferred_stations = String(clientInfo.area).split(/[,、/・\s]+/).filter(Boolean);
    if (!criteria.client_lang && /^(vi|en|ja)$/.test(clientInfo.lang || "")) criteria.client_lang = clientInfo.lang;
    const blob = `${clientInfo.notes || ""} ${clientInfo.needs || ""}`;
    if (!criteria.work_station) {
      const wsM = blob.match(/(?:nơi làm|trường|làm ở|đi làm tới|học ở|work_station)\s*[:：]?\s*([^\s,、\n]+)/i);
      if (wsM) criteria.work_station = wsM[1];
    }
    if (criteria.pet_cat_required == null && /(mèo|cat|猫)/i.test(blob)) criteria.pet_cat_required = true;
    if (criteria.occupants == null) {
      if (clientInfo.people >= 2 || /(2 người|hai người|cặp|vợ chồng|couple|mẹ con|2名|二人)/i.test(blob)) criteria.occupants = Math.max(2, +clientInfo.people || 2);
    }
  }
  if (criteria.max_rent_total != null && criteria.max_rent_total > 0 && criteria.max_rent_total < 1e3) {
    criteria.max_rent_total = Math.round(criteria.max_rent_total * 1e4);
  }
  return { clientInfo, criteria };
}
server.registerTool("list_b2b_batches", {
  title: "Danh s\xE1ch batch \u0111\xE3 qu\xE9t B2B",
  description: "Li\u1EC7t k\xEA c\xE1c file JSON bds-batch-*.json do ti\u1EC7n \xEDch qu\xE9t h\xE0ng lo\u1EA1t l\u01B0u \u1EDF Downloads/bds-scans (ti\u1EBFt ki\u1EC7m token, d\xF9ng cho c\u1EA3 Claude & Antigravity).",
  inputSchema: { limit: external_exports.number().int().min(1).max(50).optional().describe("M\u1EB7c \u0111\u1ECBnh 5"), wait_sec: external_exports.number().int().min(0).max(300).optional().describe("Ch\u1EDD t\u1ED1i \u0111a N gi\xE2y cho t\u1EDBi khi c\xF3 batch M\u1EDAI (l\u01B0u sau l\xFAc g\u1ECDi). D\xF9ng ngay sau khi b\u1EA5m \u26A1 Qu\xE9t") },
  annotations: { readOnlyHint: true }
}, async ({ limit = 5, wait_sec = 0 }) => {
  if (wait_sec > 0) {
    const t0 = Date.now(), newest = () => {
      const f2 = listBatchFiles(void 0, 1)[0];
      try {
        return f2 && statSync2(f2.file).mtimeMs > t0 - 2e3 ? f2 : null;
      } catch {
        return null;
      }
    };
    let f = newest();
    while (!f && Date.now() - t0 < wait_sec * 1e3) {
      await new Promise((r) => setTimeout(r, 2e3));
      f = newest();
    }
    if (!f) return ok(`Ch\u01B0a th\u1EA5y batch m\u1EDBi sau ${wait_sec} gi\xE2y. Ki\u1EC3m tra d\xF2ng tr\u1EA1ng th\xE1i tr\xEAn thanh \u26A1 (l\u1ED7i / ch\u01B0a \u0111\u0103ng nh\u1EADp / \u0111ang \u0111\u1ECDc chi ti\u1EBFt).`);
    return ok([f], "C\xF3 batch m\u1EDBi. G\u1ECDi score_b2b_batch (b\u1ECF tr\u1ED1ng batch_file).");
  }
  const files = listBatchFiles(void 0, limit);
  return ok(files, files.length ? `T\xECm th\u1EA5y ${files.length} batch. D\xF9ng score_b2b_batch \u0111\u1EC3 l\u1ECDc & ch\u1EA5m \u0111i\u1EC3m ngay.` : "Ch\u01B0a c\xF3 batch n\xE0o. M\u1EDF ATBB ho\u1EB7c ITANDI BB tr\xEAn Chrome v\xE0 b\u1EA5m '\u26A1 Qu\xE9t danh s\xE1ch'.");
});
var RUNS = /* @__PURE__ */ new Map();
var keepRun = (run) => {
  const now = Date.now();
  for (const [k, v] of RUNS) if (now - v.at > 3 * 36e5) RUNS.delete(k);
  while (RUNS.size >= 30) RUNS.delete(RUNS.keys().next().value);
  const id = randomUUID().slice(0, 8);
  RUNS.set(id, { ...run, at: now });
  return id;
};
var slugLabel = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
server.registerTool("score_b2b_batch", {
  title: "L\u1ECDc & ch\u1EA5m \u0111i\u1EC3m batch t\xECm nh\xE0",
  description: "\u0110\u1ECDc batch m\u1EDBi nh\u1EA5t (ho\u1EB7c batch_file ch\u1EC9 \u0111\u1ECBnh), l\u1ECDc \u0111i\u1EC1u ki\u1EC7n kh\xE1ch (ng\xE2n s\xE1ch g\u1ED3m qu\u1EA3n l\xFD, m\xB2, ga ch\u1ED7 l\xE0m work_station, m\xE8o/th\xFA c\u01B0ng, \u5916\u56FD\u4EBA\u53EF, ch\u1EC9 l\u1EA5y AD), t\xEDnh \u0111\u1EA7u v\xE0o + ph\xFAt \u0111i l\xE0m, ch\u1EA5m 0-100, x\u1EBFp AD cao \u2192 \u0111\u1EA7u v\xE0o th\u1EA5p. Tr\u1EA3 b\u1EA3n G\u1ECCN (Top ~12 tr\u01B0\u1EDDng/c\u0103n, d\u1EF1 ph\xF2ng 1 d\xF2ng, lo\u1EA1i ch\u1EC9 \u0111\u1EBFm) + run_id. save_report=true: t\u1EF1 ghi file b\xE1o c\xE1o \u0111\u1EE7 8 m\u1EE5c v\xE0o ket-qua-tim-nha/ (b\u1EA3ng Top, \u0111\u1EA7u v\xE0o t\u1EEBng kho\u1EA3n, s\u01A1 \u0111\u1ED3, d\u1EF1 ph\xF2ng, tin h\u1ECFi \u7BA1\u7406\u4F1A\u793E, b\u1EA3n g\u1EEDi kh\xE1ch) \u2014 AI KH\xD4NG c\u1EA7n vi\u1EBFt l\u1EA1i b\xE1o c\xE1o. detail='full' ch\u1EC9 khi th\u1EADt c\u1EA7n.",
  inputSchema: {
    batch_file: external_exports.string().optional().describe("\u0110\u01B0\u1EDDng d\u1EABn file JSON (b\u1ECF tr\u1ED1ng s\u1EBD t\u1EF1 l\u1EA5y file m\u1EDBi nh\u1EA5t trong Downloads/bds-scans)"),
    items: external_exports.array(external_exports.any()).optional().describe("Ho\u1EB7c truy\u1EC1n tr\u1EF1c ti\u1EBFp m\u1EA3ng c\u0103n (t\u1ED1n token \u2014 ch\u1EC9 d\xF9ng khi kh\xF4ng c\xF3 file)"),
    client_id: external_exports.string().optional().describe("ID kh\xE1ch trong BDS Tools \u0111\u1EC3 t\u1EF1 l\u1EA5y ng\xE2n s\xE1ch, ng\xF4n ng\u1EEF, ghi ch\xFA"),
    save_report: external_exports.boolean().optional().describe("true = ghi file ket-qua-tim-nha/YYYY-MM-DD-<kh\xE1ch>.md"),
    report_label: external_exports.string().optional().describe("T\xEAn ng\u1EAFn cho file b\xE1o c\xE1o, VD 'clement-saitama' (m\u1EB7c \u0111\u1ECBnh theo t\xEAn kh\xE1ch)"),
    detail: external_exports.enum(["brief", "full"]).optional().describe("brief (m\u1EB7c \u0111\u1ECBnh) | full = tr\u1EA3 m\u1ECDi tr\u01B0\u1EDDng (t\u1ED1n ~4 l\u1EA7n token)"),
    ...MATCH_CRITERIA_SCHEMA
  }
}, async ({ batch_file, items, client_id, save_report, report_label, detail = "brief", ...f }) => {
  const { clientInfo, criteria } = await resolveMatchCriteria(client_id, f);
  const loaded = items ? { file: "(inline items)", data: items } : loadBatch(batch_file);
  const res = scoreAndRankBatch(loaded.data, criteria);
  const run_id = keepRun({ pool: res._scored_all, criteria, client_id: clientInfo?.id || null, file: loaded.file });
  let report_file;
  if (save_report) {
    const label = slugLabel(report_label || clientInfo?.name) || "khach";
    const date = today();
    mkdirSync2(REPORT_DIR, { recursive: true });
    report_file = join3(REPORT_DIR, `${date}-${label}.md`);
    for (let i = 2; existsSync3(report_file); i++) report_file = join3(REPORT_DIR, `${date}-${label}-${i}.md`);
    writeFileSync2(report_file, buildReport(res, { label: report_label || clientInfo?.name || "kh\xE1ch", criteria, batch: Array.isArray(loaded.data) ? {} : loaded.data, batchFile: loaded.file, date }), "utf8");
  }
  const head = { run_id, report_file, batch_file: String(loaded.file).split(/[\\/]/).pop(), site: loaded.data?.site, scanned_at: loaded.data?.scanned_at, client: clientInfo ? { id: clientInfo.id, name: clientInfo.name, lang: clientInfo.lang } : void 0 };
  if (detail === "full") {
    const { _scored_all, _excluded_all, ...full } = res;
    return ok({ ...head, criteria, ...full });
  }
  return ok(
    { ...head, ...toBrief(res), ...save_report ? {} : { client_message: res.client_message } },
    save_report ? "B\xE1o c\xE1o \u0111\u1EE7 \u0111\xE3 ghi v\xE0o report_file. Ch\u1EC9 c\u1EA7n tr\u1EA3 Long: \u0111\u01B0\u1EDDng d\u1EABn file + b\u1EA3ng Top (rank, AD, \u0111\u1EA7u v\xE0o, t\u1ED5ng/th\xE1ng, c\u0103n, ga, link). L\u01B0u c\u0103n: save_batch_to_proposal({ run_id, indices: [rank\u2026] })." : "L\u01B0u c\u0103n: save_batch_to_proposal({ run_id, indices: [rank\u2026] })."
  );
});
server.registerTool("save_batch_to_proposal", {
  title: "L\u01B0u c\u1EE5m c\u0103n t\u1EEB batch v\xE0o kh\xE1ch & trang \u0111\u1EC1 xu\u1EA5t",
  description: "Ch\u1EC9 b\u1EB1ng 1 l\u1EC7nh: l\u01B0u/c\u1EADp nh\u1EADt kh\xE1ch (n\u1EBFu g\u1EEDi client_info) + l\u01B0u c\xE1c c\u0103n Top \u0111\xE3 ch\u1ECDn (ch\u1ED1ng tr\xF9ng theo source_url, gi\u1EEF confirmed_at=null, kh\xF4ng t\u1EF1 b\u1EADt web, gi\u1EEF AD/S\u0110T qu\u1EA3n l\xFD n\u1ED9i b\u1ED9) + t\u1EA1o ho\u1EB7c c\u1EADp nh\u1EADt trang \u0111\u1EC1 xu\u1EA5t /p/\u2026 k\xE8m \u0111\u1EE7 \u0111i\u1EC3m ph\xF9 h\u1EE3p, chi ph\xED \u0111\u1EA7u v\xE0o t\u1EEBng kho\u1EA3n, th\u1EDDi gian \u0111i l\xE0m v\xE0 link b\u1EA3n \u0111\u1ED3 \u0111\u1EC3 xem ngay trong tab Kh\xE1ch c\u1EE7a BDS Tools.",
  inputSchema: {
    client_id: external_exports.string().optional().describe("ID kh\xE1ch \u0111\xE3 c\xF3 (b\u1ECF tr\u1ED1ng n\u1EBFu t\u1EA1o m\u1EDBi qua client_info)"),
    client_info: external_exports.object(CLIENT_FIELDS).optional().describe("T\u1EA1o kh\xE1ch m\u1EDBi ho\u1EB7c c\u1EADp nh\u1EADt th\xF4ng tin/\u0111i\u1EC1u ki\u1EC7n kh\xE1ch r\xF5 r\xE0ng tr\u01B0\u1EDBc khi l\u01B0u c\u0103n"),
    run_id: external_exports.string().optional().describe("run_id t\u1EEB score_b2b_batch (khuy\xEAn d\xF9ng): l\u01B0u \u0111\xFAng c\xE1c c\u0103n \u0111\xE3 ch\u1EA5m, kh\xF4ng c\u1EA7n g\u1EEDi l\u1EA1i \u0111i\u1EC1u ki\u1EC7n / batch_file"),
    batch_file: external_exports.string().optional().describe("\u0110\u01B0\u1EDDng d\u1EABn file JSON (m\u1EB7c \u0111\u1ECBnh file m\u1EDBi nh\u1EA5t trong Downloads/bds-scans). B\u1ECF qua khi c\xF3 run_id"),
    items: external_exports.array(external_exports.any()).optional().describe("Ho\u1EB7c truy\u1EC1n tr\u1EF1c ti\u1EBFp m\u1EA3ng c\u0103n"),
    indices: external_exports.array(external_exports.number().int().min(1)).optional().describe("S\u1ED1 rank c\xE1c c\u0103n mu\u1ED1n l\u01B0u (\u0111\xFAng s\u1ED1 rank score_b2b_batch tr\u1EA3, VD [1, 2, 3]). B\u1ECF tr\u1ED1ng \u2192 l\u1EA5y top_n (m\u1EB7c \u0111\u1ECBnh 5)"),
    proposal_id: external_exports.string().optional().describe("ID trang \u0111\u1EC1 xu\u1EA5t mu\u1ED1n c\u1EADp nh\u1EADt th\xEAm/thay c\u0103n (b\u1ECF tr\u1ED1ng \u2192 t\u1EA1o trang \u0111\u1EC1 xu\u1EA5t m\u1EDBi)"),
    title: external_exports.string().optional(),
    message: external_exports.string().optional(),
    notes_by_index: external_exports.record(external_exports.string()).optional().describe("Ghi ch\xFA c\xF4ng khai theo s\u1ED1 th\u1EE9 t\u1EF1 (VD {'1': 'G\u1EA7n ga 6p, m\u1EDBi s\u1EEDa 2024'})"),
    mark_sent: external_exports.boolean().optional().describe("M\u1EB7c \u0111\u1ECBnh false (ch\u01B0a t\u1EF1 \u0111\u1ED5i b\u01B0\u1EDBc sang \u0110\xE3 g\u1EEDi nh\xE0 \u0111\u1EC3 Long x\xE1c nh\u1EADn tr\u1ED1ng tr\u01B0\u1EDBc)"),
    ...MATCH_CRITERIA_SCHEMA
  }
}, async ({ run_id, client_id, client_info, batch_file, items, indices, proposal_id, title, message, notes_by_index = {}, mark_sent = false, ...f }) => {
  const run = run_id ? RUNS.get(run_id) : null;
  if (run_id && !run) throw new Error("run_id \u0111\xE3 h\u1EBFt h\u1EA1n (gi\u1EEF 3 gi\u1EDD) ho\u1EB7c MCP v\u1EEBa kh\u1EDFi \u0111\u1ED9ng l\u1EA1i. G\u1ECDi l\u1EA1i score_b2b_batch r\u1ED3i d\xF9ng run_id m\u1EDBi.");
  if (run && !client_id && !client_info?.name) client_id = run.client_id || void 0;
  let cid = client_id;
  let clientObj = null;
  if (cid) {
    clientObj = client_info && Object.keys(clean(client_info)).length ? await upd("clients", cid, clean(client_info)) : await one("clients", cid);
  } else if (client_info?.name) {
    clientObj = (await ins("clients", { need: "rent", stage: "new", next_action_at: today(), ...clean(client_info) }))[0];
    cid = clientObj.id;
  } else {
    throw new Error("C\u1EA7n client_id ho\u1EB7c client_info.name.");
  }
  let criteria, pool;
  if (run) ({ criteria, pool } = run);
  else {
    ({ criteria } = await resolveMatchCriteria(cid, f));
    const loaded = items ? { file: "(inline items)", data: items } : loadBatch(batch_file);
    pool = scoreAndRankBatch(loaded.data, criteria)._scored_all || [];
  }
  if (!pool.length) throw new Error("Kh\xF4ng c\xF3 c\u0103n n\xE0o \u0111\u1EA1t \u0111i\u1EC1u ki\u1EC7n trong batch \u0111\u1EC3 l\u01B0u.");
  const chosen = indices?.length ? indices.map((n) => pool[n - 1]).filter(Boolean) : pool.slice(0, criteria.top_n || 5);
  if (!chosen.length) throw new Error("C\xE1c s\u1ED1 th\u1EE9 t\u1EF1 indices ch\u1ECDn kh\xF4ng h\u1EE3p l\u1EC7.");
  const normUrl = (u) => String(u || "").split("#")[0].replace(/\/+$/, "");
  const urlKeys = [...new Set(chosen.map((c) => normUrl(c.source_url)).filter(Boolean))];
  const existing = [];
  for (let i = 0; i < urlKeys.length; i += 100) {
    const chunk = urlKeys.slice(i, i + 100);
    const withSlash = [...new Set(chunk.flatMap((u) => [u, u + "/"]))];
    const rows = await sel("properties", { select: "id,source_url,photos,plan_photo,confirmed_at,ad_allowed,web_published,web_optout", filters: [{ col: "source_url", op: "in", value: withSlash }], limit: 200 });
    existing.push(...rows);
  }
  const byUrl = new Map(existing.filter((p) => p.source_url).map((p) => [normUrl(p.source_url), p]));
  const savedProps = [];
  const propItems = [];
  for (let i = 0; i < chosen.length; i++) {
    const c = chosen[i];
    const rankNum = c.rank ?? (indices?.length ? indices[i] : i + 1);
    const raw = c._raw_prop || {};
    const urlKey = normUrl(c.source_url);
    const match = urlKey ? byUrl.get(urlKey) : null;
    const internalNotes = [
      c.atbb_keyword || "",
      c.ad_months ? `AD ${Math.round(c.ad_months * 100)}% (${c.ad_yen?.toLocaleString("en-US") || ""}\u5186)` : "AD ?",
      `\u5E83\u544A\u63B2\u8F09: ${c.ad_allowed ? "\u53EF" : "\u4E0D\u53EF/ch\u01B0a r\xF5"}`,
      c.mgmt_company ? `Qu\u1EA3n l\xFD: ${c.mgmt_company}${c.mgmt_tel ? " " + c.mgmt_tel : ""}` : "",
      raw.notes || ""
    ].filter(Boolean).join(" \xB7 ").slice(0, 1e3);
    const row = clean({
      title: c.title,
      kind: raw.kind || "rent",
      station: c.station || void 0,
      walk_min: c.walk_min ?? void 0,
      address: c.address || void 0,
      rent: c.rent || void 0,
      kanri: c.kanri ?? 0,
      monthly_extra: c.monthly_extra ?? 0,
      shiki: raw.shiki ?? 0,
      rei: raw.rei ?? 0,
      layout: c.layout || void 0,
      size_m2: c.size_m2 ?? void 0,
      built_year: c.built_year ?? void 0,
      floor: c.floor || void 0,
      foreigner_ok: c.foreigner_ok,
      pet_ok: c.pet_ok,
      ad_months: c.ad_months || void 0,
      ad_allowed: !!c.ad_allowed,
      source_url: urlKey || void 0,
      source_title: raw.source_title || c.title,
      notes: internalNotes
    });
    let saved;
    if (match) {
      saved = await upd("properties", match.id, row);
    } else {
      saved = (await ins("properties", { ...row, web_published: false, web_optout: true, available: true, confirmed_at: null, photos: [] }))[0];
      if (urlKey) byUrl.set(urlKey, saved);
    }
    if (c.ad_allowed && c.plan_url && !saved.plan_photo && /^https?:\/\//i.test(c.plan_url)) {
      try {
        const r = await fetch(c.plan_url);
        if (r.ok) {
          let buf = Buffer.from(await r.arrayBuffer());
          let ct = (r.headers.get("content-type") || "image/jpeg").split(";")[0];
          if (!/svg/.test(ct)) ({ buf, contentType: ct } = cropPlanBuffer(buf, ct));
          const up = await api({ op: "upload", property_id: saved.id, base64: buf.toString("base64"), content_type: ct });
          if (up?.path) {
            await upd("properties", saved.id, { photos: [...saved.photos || [], up.path], plan_photo: up.path });
          }
        }
      } catch (e2) {
        console.error("[bds-tools] L\u1ED7i t\u1EA3i s\u01A1 \u0111\u1ED3", saved.id, e2?.message || e2);
      }
    }
    savedProps.push({ rank: c.rank, property_id: saved.id, title: saved.title, link: urlKey || void 0, map: c.google_maps_url || void 0, matched_existing: !!match || void 0 });
    propItems.push({
      property_id: saved.id,
      note: notes_by_index[String(rankNum)] || "",
      rank: rankNum,
      score: c.score,
      monthly_total: c.monthly_total,
      initial_cost_est: c.initial_cost_est,
      initial_items: c.initial_items,
      walk_min: c.walk_min,
      transit_min: c.transit_min,
      commute_min: c.commute_min,
      commute_label: c.commute_label,
      warnings: c._warnings || c.floorplan_flags || [],
      google_maps_url: c.google_maps_url,
      source_url: urlKey,
      atbb_keyword: c.atbb_keyword,
      plan_url: c.plan_url,
      ad_months: c.ad_months,
      ad_allowed: c.ad_allowed,
      mgmt_company: c.mgmt_company,
      mgmt_tel: c.mgmt_tel
    });
  }
  const L = criteria.client_lang || clientObj.lang || "vi";
  let pz;
  if (proposal_id) {
    pz = await upd("proposals", proposal_id, clean({
      items: propItems,
      ...title ? { title } : {},
      ...message ? { message } : {}
    }));
  } else {
    [pz] = await ins("proposals", {
      client_id: cid,
      lang: L,
      items: propItems,
      title: title || (L === "ja" ? `${clientObj.name}\u69D8\u3078\u306E\u3054\u63D0\u6848` : L === "en" ? `Homes for ${clientObj.name}` : `Nh\xE0 \u0111\u1EC1 xu\u1EA5t cho ${clientObj.name}`),
      message: message || (L === "en" ? `Hi ${clientObj.name}, here are the homes I picked for you. Tap "I'd like to view" on any you like.` : L === "ja" ? `${clientObj.name}\u69D8\u3001\u3054\u5E0C\u671B\u306B\u5408\u3046\u7269\u4EF6\u3092\u307E\u3068\u3081\u307E\u3057\u305F\u3002` : `Ch\xE0o ${clientObj.name}, \u0111\xE2y l\xE0 c\xE1c c\u0103n m\xECnh ch\u1ECDn theo \u0111i\u1EC1u ki\u1EC7n c\u1EE7a b\u1EA1n. C\u0103n n\xE0o b\u1EA1n th\xEDch th\xEC b\u1EA5m "Mu\u1ED1n \u0111i xem" nh\xE9.`)
    });
  }
  const clientPatch = { next_action: `G\u1ECDi x\xE1c nh\u1EADn tr\u1ED1ng ${savedProps.length} c\u0103n cho ${clientObj.name}`, next_action_at: today() };
  if (mark_sent && clientObj.stage === "new") clientPatch.stage = "proposed";
  await upd("clients", cid, clientPatch);
  let savedSearchId = null;
  try {
    const firstGeo = chosen.find((c) => +c._raw_prop?.lat && +c._raw_prop?.lon);
    const maxPriceMan = criteria.max_rent_total ? Math.round(criteria.max_rent_total / 1e4) : "";
    const crit = {
      near: firstGeo ? { lat: +firstGeo._raw_prop.lat, lon: +firstGeo._raw_prop.lon, km: 3, maxMin: criteria.max_commute_min || 0, label: (criteria.preferred_stations || [])[0] || firstGeo.station || clientObj.area || "" } : null,
      b: null,
      poly: null,
      f: {
        price: maxPriceMan ? String(maxPriceMan) : "",
        lay: "",
        size: criteria.min_size_m2 ? String(criteria.min_size_m2) : "",
        walk: criteria.max_walk_min ? String(criteria.max_walk_min) : "",
        src: "",
        feats: [...criteria.pet_required || criteria.pet_cat_required ? ["pet"] : []],
        kind: ""
      }
    };
    const ssName = `${clientObj.name}${criteria.preferred_stations?.length ? " \xB7 " + criteria.preferred_stations.slice(0, 2).join("\u30FB") : ""}`.slice(0, 80);
    const existingSs = await sel("saved_searches", { select: "id", filters: [{ col: "client_id", op: "eq", value: cid }], limit: 1 });
    if (existingSs.length) {
      await upd("saved_searches", existingSs[0].id, { name: ssName, crit, last_seen_at: (/* @__PURE__ */ new Date()).toISOString() });
      savedSearchId = existingSs[0].id;
    } else if (crit.near || crit.f.price) {
      const [created] = await ins("saved_searches", { client_id: cid, name: ssName, crit, last_seen_at: (/* @__PURE__ */ new Date()).toISOString() });
      savedSearchId = created?.id || null;
    }
  } catch (e2) {
    console.error("[bds-tools] saved_searches sync:", e2?.message || e2);
  }
  return ok({
    client_id: cid,
    client_name: clientObj.name,
    proposal_id: pz.id,
    slug: pz.slug,
    link: `${APP_URL}/p/${pz.slug}`,
    saved_count: savedProps.length,
    saved_search_id: savedSearchId,
    saved_properties: savedProps
  }, `\u0110\xE3 l\u01B0u ${savedProps.length} c\u0103n v\xE0 g\u1EAFn v\xE0o kh\xE1ch "${clientObj.name}" (${APP_URL}/p/${pz.slug}). Nh\u1EAFc Long g\u1ECDi \u7BA1\u7406\u4F1A\u793E x\xE1c nh\u1EADn c\xF2n tr\u1ED1ng tr\u01B0\u1EDBc khi g\u1EEDi link.`);
});
server.registerTool("tanuki_video_spec", {
  title: "T\u1EA1o k\u1ECBch b\u1EA3n/video Tanuki (Level 1\u20133)",
  description: "T\u1EA1o spec JSON \u0111\u1ED3ng nh\u1EA5t th\u01B0\u01A1ng hi\u1EC7u Japan Home Support / Tanuki Boss (\u30BF\u30CC\u30AD\u793E\u9577) cho M\u1ECCI AI t\u1EA1o video (Kling, Runway, Hailuo, Veo, Sora, Live2D/PNGTuber) v\xE0 tu\u1EF3 ch\u1ECDn g\u1ECDi marketing/tanuki_video.py d\u1EF1ng th\u1EB3ng MP4 1080\xD71920 gi\u1ECDng ti\u1EBFng Nh\u1EADt. T\u1EF1 b\u1ECF AD/S\u0110T/link ngo\xE0i.",
  inputSchema: {
    property_id: external_exports.string().describe("UUID c\u1EE7a c\u0103n trong BDS Tools"),
    level: external_exports.enum(["1", "2", "3"]).optional().describe("1 = sprite t\u1EF1 \u0111\u1ED9ng, 2 = k\xE8m prompt clip AI (Kling/Runway/Veo), 3 = k\xE8m c\u1EA5u h\xECnh PNGTuber/Live2D"),
    voice_backend: external_exports.enum(["auto", "avocado_v2", "custom_audio", "voicevox", "edge-tts"]).optional().describe("Gi\u1ECDng \u0111\xE3 kho\xE1: avocado_v2:vd7409_ja_jp_80feffae (ja-JP, t\u1ED1c \u0111\u1ED9 112, nam thanh ni\xEAn tr\u1EBB vui v\u1EBB). D\xF9ng custom_audio/avocado_v2 cho b\u1EA3n \u0111\u0103ng th\u1EADt."),
    render: external_exports.boolean().optional().describe("true = l\u01B0u spec JSON v\xE0 ch\u1EA1y marketing/tanuki_video.py xu\u1EA5t MP4 ngay")
  },
  annotations: { readOnlyHint: false }
}, async ({ property_id, level = "2", voice_backend = "auto", render = false }) => {
  const rows = await sel("properties", {
    select: "id,title,station,walk_min,rent,kanri,monthly_extra,shiki,rei,zero_initial,layout,size_m2,built_year,address,ad_allowed,foreigner_ok,pet_ok,furnished,kind,photos,source_url,notes",
    filters: [{ col: "id", op: "eq", value: property_id }],
    limit: 1
  });
  const p = rows[0];
  if (!p) return fail("Kh\xF4ng t\xECm th\u1EA5y c\u0103n: " + property_id);
  const envFee = /leopalace21\.com/.test(p.source_url || "") && !+p.monthly_extra ? 550 : +p.monthly_extra || 0;
  const monthly = (+p.rent || 0) + (+p.kanri || 0) + envFee;
  const isLeo = p.kind === "leo" || /leopalace21\.com/.test(p.source_url || "");
  const isRei0 = +p.rei === 0 || /礼金ゼロ/.test(p.notes || "");
  const isShiki0 = +p.shiki === 0 || !!p.zero_initial;
  const shortName = String(p.title || "").split(" \xB7 ").pop() || p.title || "Apartment";
  const st = p.station || "\u99C5";
  const walk = +p.walk_min || 0;
  const yen2 = (n) => "\xA5" + Math.round(+n || 0).toLocaleString("ja-JP");
  const badge = isRei0 && isShiki0 ? "\u6577\u793C0\u5186" : isRei0 ? "\u793C\u91D10\u5186" : isShiki0 ? "\u6577\u91D10\u5186" : p.furnished ? "\u5BB6\u5177\u5BB6\u96FB\u4ED8" : "\u6CE8\u76EE\u7269\u4EF6";
  const honestMinus = walk >= 13 ? `\u99C5\u307E\u3067\u5F92\u6B69${walk}\u5206` : (+p.size_m2 || 99) < 18 ? `\u5C11\u3057\u30B3\u30F3\u30D1\u30AF\u30C8 ${p.size_m2}\u33A1` : (+p.built_year || 9999) < 2005 ? `\u7BC9${p.built_year}\u5E74\uFF08\u8981\u5185\u898B\uFF09` : "\u521D\u671F\u8CBB\u7528\u306F\u8981\u78BA\u8A8D";
  const spec = {
    schema: "jhs.tanuki.video_spec.v1",
    level: Number(level),
    id: `tanuki-${String(p.id).slice(0, 8)}`,
    output_base: `marketing/tanuki/out/tanuki-${String(p.id).slice(0, 8)}`,
    brand_bible: "marketing/tanuki/brand-bible.json",
    music_db: -18.5,
    voice: {
      locked: true,
      voice_id: "avocado_v2:vd7409_ja_jp_80feffae",
      language: "ja-JP",
      persona: "young cheerful clear male (no older/deeper voice)",
      speed: 112,
      backend: voice_backend,
      verify_audio_before_publish: true
    },
    property: {
      id: p.id,
      building_short: shortName,
      station: st,
      walk_min: walk,
      layout: p.layout || "",
      size_m2: p.size_m2 || 0,
      built_year: p.built_year || "",
      monthly_total: monthly,
      badge
    },
    beats: [
      { beat: "hook", pose: "shock", sfx: "oh", chip: "\u90E8\u5C4B\u30C1\u30A7\u30C3\u30AF", photo: p.photos?.[0] || "", photo_tag: p.built_year ? `\u7BC9${p.built_year} \xB7 ${p.furnished ? "\u5BB6\u5177\u5BB6\u96FB\u3064\u304D" : p.layout || ""}` : "", sub_ja: `\u6708${yen2(monthly)}\u30FB${badge}!?`, sub_en: `${yen2(monthly)}/mo all-in \xB7 ${st} ${walk}m`, voice_ja: `\u3048\u3063\u3001${st.replace(/駅$/, "")}\u99C5\u30A8\u30EA\u30A2\u3067\u6708${Math.round(monthly / 1e3) * 1e3}\u5186\u3001\u3057\u304B\u3082${badge}\u3067\u3059\u304B\uFF1F` },
      { beat: "check_1", pose: "point", sfx: "ding", chip: "\u3044\u3044\u70B9\u2460", photo: p.photos?.[1] || p.photos?.[0] || "", photo_tag: `\u3007 ${p.layout || ""} ${p.size_m2 || ""}\u33A1`, sub_ja: p.furnished ? "\u5BB6\u5177\u5BB6\u96FB\u3064\u304D\u3067\u3059\u3050\u4F4F\u3081\u308B\uFF01" : "\u9593\u53D6\u308A\u3068\u8A2D\u5099\u3092\u30C1\u30A7\u30C3\u30AF\uFF01", sub_en: p.furnished ? "Furnished & move-in ready" : "Bright layout & clean finish", voice_ja: p.furnished ? "\u307E\u305A\u3044\u3044\u70B9\u3072\u3068\u3064\u3081\u3002\u5BB6\u5177\u5BB6\u96FB\u3064\u304D\u3060\u304B\u3089\u3001\u5F15\u3063\u8D8A\u3057\u521D\u65E5\u304B\u3089\u697D\u306B\u66AE\u3089\u305B\u307E\u3059\u3002" : "\u307E\u305A\u3044\u3044\u70B9\u3072\u3068\u3064\u3081\u3002\u66AE\u3089\u3057\u3084\u3059\u3044\u9593\u53D6\u308A\u3067\u3001\u6BCE\u65E5\u5FEB\u9069\u306B\u4F7F\u3048\u307E\u3059\u3002" },
      { beat: "check_2", pose: "happy", sfx: "pop", chip: "\u3044\u3044\u70B9\u2461", photo: p.photos?.[2] || p.photos?.[0] || "", photo_tag: `\u3007 ${st} \u5F92\u6B69${walk}\u5206`, sub_ja: `${isShiki0 ? "\u6577\u91D10\u5186" : "\u521D\u671F\u8CBB\u7528\u76F8\u8AC7OK"}\u30FB\u5916\u56FD\u4EBAOK`, sub_en: `${isShiki0 ? "\xA50 deposit" : "Foreigner-friendly"} \xB7 Online OK`, voice_ja: "\u3075\u305F\u3064\u3081\u3002\u5916\u56FD\u4EBA\u306E\u65B9\u3082\u76F8\u8AC7\u3057\u3084\u3059\u304F\u3001\u30AA\u30F3\u30E9\u30A4\u30F3\u3067\u306E\u624B\u7D9A\u304D\u3082\u5BFE\u5FDC\u3057\u3066\u3044\u307E\u3059\u3002" },
      { beat: "honest_minus", pose: "hmm", sfx: "pop", chip: "\u6B63\u76F4\u306A\u6CE8\u610F\u70B9", photo: p.photos?.[3] || p.photos?.[0] || "", photo_tag: `\u25B3 ${honestMinus}`, sub_ja: `\u6B63\u76F4\u3001${honestMinus}\u3002`, sub_en: `Honest note: check ${walk}m walk / size`, voice_ja: `\u305F\u3060\u6B63\u76F4\u306B\u8A00\u3046\u3068\u3001${honestMinus}\u3068\u3044\u3046\u70B9\u3060\u3051\u306F\u4E8B\u524D\u306B\u78BA\u8A8D\u3057\u3066\u304A\u304D\u307E\u3057\u3087\u3046\u3002` },
      { beat: "verdict_cost", pose: "approve", sfx: "stamp", chip: "\u793E\u9577\u306E\u5224\u5B9A", photo: p.photos?.[4] || p.photos?.[0] || "", photo_tag: `\u3007 ${badge}`, stamp: "\u5408\u683C / PASS", stamp_sub: "\u6761\u4EF6\u30C1\u30A7\u30C3\u30AF\u6E08\u307F\u30FB\u304A\u3059\u3059\u3081\uFF01", show_cost: true, cost_lines: [["\u6577\u91D1 / \u793C\u91D1", `${isShiki0 ? "\xA50" : `${p.shiki || 0}\u30F6\u6708`} / ${isRei0 ? "\xA50" : `${p.rei || 0}\u30F6\u6708`}`], ["\u4EF2\u4ECB\u624B\u6570\u6599", isLeo ? "\xA50\uFF08\u30EC\u30AA\u30D1\u30EC\u30B9\uFF09" : "\u8981\u78BA\u8A8D"], ["\u6708\u984D\u5408\u8A08", yen2(monthly)]], sub_ja: "\u5224\u5B9A\u306F\u5408\u683C\uFF01\u8A73\u7D30\u306F\u6C17\u8EFD\u306B\u30B3\u30E1\u30F3\u30C8\u3067\u3002", sub_en: "Verdict: PASS \xB7 Balanced value & low upfront", voice_ja: "\u5224\u5B9A\u306F\u5408\u683C\u3002\u521D\u671F\u8CBB\u7528\u3092\u6291\u3048\u305F\u3044\u4EBA\u306B\u304A\u3059\u3059\u3081\u3067\u304D\u308B\u4E00\u90E8\u5C4B\u3067\u3059\u3002" },
      { beat: "cta", pose: "wave", sfx: "whoosh", chip: "\u30B3\u30E1\u30F3\u30C8\u6B53\u8FCE", photo: p.photos?.[5] || p.photos?.[0] || "", photo_tag: "EN \xB7 \u65E5\u672C\u8A9E \xB7 VI OK", sub_ja: "\u4F4F\u307F\u305F\u3044\u99C5\u540D\u3092\u30B3\u30E1\u30F3\u30C8\u3057\u3066\u306D\uFF01", sub_en: "Comment your station \xB7 Any language OK", voice_ja: "\u3069\u306E\u99C5\u306B\u4F4F\u307F\u305F\u3044\u304B\u3001\u30B3\u30E1\u30F3\u30C8\u3067\u6559\u3048\u3066\u304F\u3060\u3055\u3044\u306D\u3002\u82F1\u8A9E\u3082\u65E5\u672C\u8A9E\u3082\u30AA\u30C3\u30B1\u30FC\u3067\u3059\u3002" }
    ],
    ai_video_prompts: Number(level) >= 2 ? {
      reference_image: "marketing/tanuki/avatar-tanuki-master.jpg",
      manifest: "marketing/tanuki/ai-video-clips.json",
      note: "D\xF9ng Kling/Runway/Hailuo/Veo t\u1EA1o 5 clip 3s n\u1EC1n magenta #FF00FF b\u1ECF v\xE0o marketing/tanuki/clips/ \u2192 tanuki_video.py t\u1EF1 thay sprite t\u0129nh b\u1EB1ng clip chuy\u1EC3n \u0111\u1ED9ng th\u1EADt!"
    } : void 0,
    rig_pack: Number(level) >= 3 ? "marketing/tanuki/rig-pack.json" : void 0,
    caption: `${yen2(monthly)}/mo${envFee ? " all-in" : ""} \xB7 ${p.layout || ""} ${p.size_m2 || ""}\u33A1 \xB7 ${st} ${walk} min walk (${badge})
${st} \u5F92\u6B69${walk}\u5206\u30FB${p.layout || ""} ${p.size_m2 || ""}\u33A1\u30FB${badge}\u30FB\u5916\u56FD\u4EBAOK

Which station do you want to live near? Comment below!
\u4F4F\u307F\u305F\u3044\u99C5\u3092\u30B3\u30E1\u30F3\u30C8\u3057\u3066\u306D\uFF08EN / \u3084\u3055\u3057\u3044\u65E5\u672C\u8A9E / Ti\u1EBFng Vi\u1EC7t OK\uFF09
#RentInJapan #JapanApartment #ForeignerFriendly #MovingToJapan #\u5916\u56FD\u4EBAOK #\u8CC3\u8CB8 #\u4E00\u4EBA\u66AE\u3089\u3057`
  };
  const warn = p.ad_allowed ? void 0 : "\u26A0 C\u0103n n\xE0y ch\u01B0a c\xF3 \u5E83\u544A\u8EE2\u8F09\u53EF \u2014 ch\u1EC9 d\xF9ng l\xE0m video nh\xE1p n\u1ED9i b\u1ED9 / ki\u1EC3m tra tr\u01B0\u1EDBc khi \u0111\u0103ng c\xF4ng khai!";
  if (render) {
    const fsMod = await import("node:fs");
    const pathMod = await import("node:path");
    const cpMod = await import("node:child_process");
    const specDir = pathMod.join(process.cwd(), "marketing", "tanuki", "specs");
    fsMod.mkdirSync(specDir, { recursive: true });
    const specFile = pathMod.join(specDir, `${spec.id}.json`);
    fsMod.writeFileSync(specFile, JSON.stringify(spec, null, 2), "utf8");
    const py = cpMod.spawnSync("python", ["marketing/tanuki_video.py", specFile], { encoding: "utf8" });
    if (py.status !== 0) return fail(`Render l\u1ED7i: ${(py.stderr || py.stdout || "").slice(-500)}`);
    return ok({ spec_file: specFile, spec, stdout: py.stdout.slice(-600), warning: warn });
  }
  return ok({ spec, warning: warn });
});
var FILTER = external_exports.object({ col: external_exports.string(), op: external_exports.enum(["eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "in", "is", "contains"]), value: external_exports.any() });
var TABLE = external_exports.enum(["clients", "properties", "channels", "post_log", "templates", "proposals", "proposal_events", "fb_leads", "ext_jobs", "saved_searches", "price_history", "web_rules", "lead_rules", "deals", "screening_logs"]);
server.registerTool("query_table", {
  title: "\u0110\u1ECDc b\u1EA3ng (n\xE2ng cao)",
  description: "\u0110\u1ECDc tr\u1EF1c ti\u1EBFp m\u1ED9t b\u1EA3ng v\u1EDBi b\u1ED9 l\u1ECDc, khi c\xE1c c\xF4ng c\u1EE5 tr\xEAn ch\u01B0a \u0111\u1EE7. Ch\u1EC9 d\u1EEF li\u1EC7u c\u1EE7a Long.",
  inputSchema: { table: TABLE, select: external_exports.string().optional().describe("N\xEAn ch\u1ECDn c\u1ED9t, VD 'id,title,rent'. B\u1ECF tr\u1ED1ng = m\u1ECDi c\u1ED9t tr\u1EEB c\u1ED9t d\xE0i (source_text, card_text; fb_leads.content c\u1EAFt 300 ch\u1EEF)"), filters: external_exports.array(FILTER).optional(), order_by: external_exports.string().optional(), ascending: external_exports.boolean().optional(), limit: external_exports.number().int().optional().describe("M\u1EB7c \u0111\u1ECBnh 20, t\u1ED1i \u0111a 1000") },
  annotations: { readOnlyHint: true }
}, async ({ table, select, filters, order_by, ascending, limit = 20 }) => {
  const j = await api({ op: "select", table, select, filters, order: order_by ? { col: order_by, asc: !!ascending } : void 0, limit });
  const all = !select || select.trim() === "*";
  return ok({ count: j.count, rows: all ? (j.rows || []).map((r) => dropLong(table, r)) : j.rows }, j.count > (j.rows || []).length ? `${(j.rows || []).length}/${j.count} d\xF2ng (t\u0103ng limit \u0111\u1EC3 xem th\xEAm)` : void 0);
});
server.registerTool("mutate_table", {
  title: "Ghi b\u1EA3ng (n\xE2ng cao)",
  description: "insert / update / delete tr\u1EF1c ti\u1EBFp. update v\xE0 delete b\u1EAFt bu\u1ED9c c\xF3 filters. H\u1ECFi Long tr\u01B0\u1EDBc khi xo\xE1.",
  inputSchema: { op: external_exports.enum(["insert", "update", "delete"]), table: TABLE, values: external_exports.any().optional(), filters: external_exports.array(FILTER).optional() },
  annotations: { destructiveHint: true }
}, async ({ op, table, values, filters }) => {
  const j = await api({ op, table, values, filters });
  return ok(op === "delete" ? { deleted: j.deleted } : { count: (j.rows || []).length, rows: (j.rows || []).map((r) => dropLong(table, r)) });
});
server.registerTool(
  "check_connection",
  { title: "Ki\u1EC3m tra k\u1EBFt n\u1ED1i", description: "Ki\u1EC3m tra kho\xE1 AI, k\u1EBFt n\u1ED1i tool v\xE0 tr\xECnh duy\u1EC7t d\xF9ng \u0111\u1EC3 xu\u1EA5t \u1EA3nh th\u1EBB.", inputSchema: {}, annotations: { readOnlyHint: true } },
  async () => {
    const w = await api({ op: "whoami" });
    return ok({ connected: true, key_name: w.key_name, api: API_URL, card_browser: findBrowser() || "kh\xF4ng t\xECm th\u1EA5y Chrome/Edge", card_out_dir: OUT_DIR });
  }
);
await server.connect(new StdioServerTransport());
if (!API_KEY) console.error("[bds-tools] Ch\u01B0a c\xF3 kho\xE1 AI: ch\u1EA1y `node install.mjs` \u0111\u1EC3 c\xE0i.");
/*! Bundled license information:

uri-js/dist/es5/uri.all.js:
  (** @license URI.js v4.4.1 (c) 2011 Gary Court. License: http://github.com/garycourt/uri-js *)
*/

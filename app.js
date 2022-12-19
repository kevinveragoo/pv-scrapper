"use strict";
exports.__esModule = true;
var axios_1 = require("axios");
var util_1 = require("util");
var Stream = require("stream");
var fs_1 = require("fs");
var Jimp = require("jimp");
var Orientation;
(function (Orientation) {
    Orientation[Orientation["Vertical"] = 0] = "Vertical";
    Orientation[Orientation["Horizontal"] = 1] = "Horizontal";
})(Orientation || (Orientation = {}));
;
var maxPV = 1200;
var colorToPvDictionary = new Map();
var finished = (0, util_1.promisify)(Stream.finished);
var baseFileName = new Date().toLocaleString().replace(" ", "_").replace(/:/g, "_").replace(/\//g, "_").replace(/,/g, "_");
function downloadFile(url, imageDescription, legendDescription) {
    var imageFileName = "image" + baseFileName + ".png";
    var imagePathName = "./" + imageFileName;
    var writer = (0, fs_1.createWriteStream)(imagePathName);
    (0, axios_1["default"])({ method: "get", url: url, responseType: "stream" }).then(function (response) {
        response.data.pipe(writer);
        finished(writer).then(function () {
            processImage(imagePathName, imageDescription, legendDescription);
        });
    })["catch"](function (error) {
        console.log("Could not get an image at " + { url: url });
        console.log(error);
    });
}
function processImage(imagePathName, imageDescription, legendDescription) {
    Jimp.read(imagePathName).then(function (image) {
        var _a;
        // Generate {Color: PV} dictionary from image legend.
        for (var xPosition = legendDescription.start; xPosition <= legendDescription.end; xPosition++) {
            var rgba = Jimp.intToRGBA(image.getPixelColour(xPosition, legendDescription.base));
            var rgbString = rgba.r.toString() + rgba.g.toString() + rgba.b.toString();
            var pv = pvAtPosition(xPosition, legendDescription);
            colorToPvDictionary.set(rgbString, pv);
        }
        // Scan image.
        var row = [];
        for (var x = 0; x < image.getWidth(); x++) {
            for (var y = 0; y < image.getHeight(); y++) {
                var rgba = Jimp.intToRGBA(image.getPixelColor(x, y));
                var rgbString = rgba.r.toString() + rgba.g.toString() + rgba.b.toString();
                var pv = (_a = colorToPvDictionary.get(rgbString)) !== null && _a !== void 0 ? _a : 0;
                var pvString = void 0;
                if (pv == 0) {
                    pvString = "000";
                }
                else {
                    pvString = pv.toString();
                    var coordinate = xyToCoordinate(x, y, serisImageDescription);
                    row.push("".concat(coordinate.lat, "\t").concat(coordinate.lon, "\t").concat(pvString));
                }
                ;
            }
        }
        writeToFile(row);
    })["catch"](function (error) {
        console.log("Jimp could not read image file.");
        console.log(error);
    });
}
function pvAtPosition(position, legendPosition) {
    switch (legendPosition.orientation) {
        case Orientation.Horizontal:
            return Math.round((position - legendPosition.start) * (1200 / (legendPosition.end - legendPosition.start)));
        case Orientation.Vertical:
            return 0; // To Implement
    }
}
;
function xyToCoordinate(x, y, imageDescription) {
    var latDelta = ((imageDescription.topLeftCoordinate.lat - imageDescription.bottomRightCoordinate.lat) / imageDescription.height) * x;
    var lonDelta = ((imageDescription.bottomRightCoordinate.lon - imageDescription.topLeftCoordinate.lon) / imageDescription.width) * y;
    var lat = Math.round((imageDescription.topLeftCoordinate.lat + latDelta) * 100000) / 100000;
    var lon = Math.round((imageDescription.topLeftCoordinate.lon + lonDelta) * 100000) / 100000;
    return { lat: lat, lon: lon };
}
;
function writeToFile(data) {
    // console.log(...data);
    var outputFileName = "pv" + baseFileName + ".txt";
    var outputPathName = "./" + outputFileName;
    var writeStream = (0, fs_1.createWriteStream)(outputPathName);
    data.forEach(function (value) { return writeStream.write("".concat(value, "\n")); });
    writeStream.on('finish', function () {
        // console.log(`wrote all the array data to file ${outputPathName}`);
    });
    writeStream.on('error', function (err) {
        console.error("There is an error writing the file ".concat(outputPathName, " => ").concat(err));
    });
    writeStream.end();
}
;
var serisImageDescription = { width: 1184, height: 663, topLeftCoordinate: { lat: 1.47403, lon: 103.61444 }, bottomRightCoordinate: { lat: 1.2340, lon: 104.03612 } };
var serisLegendDescription = { orientation: Orientation.Horizontal, base: 509, start: 860, end: 1116 };
var serisImageURL = "https://www.solar-repository.sg/ftp_up/irradiance/NSR_IrrMap.png?y=50EF9CEF0DCCB8C61DD3340D73616F5B";
downloadFile(serisImageURL, serisImageDescription, serisLegendDescription);
//https://www.ema.gov.sg/solarmap.aspx

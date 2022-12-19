/*


Compile to binary with: pkg --targets node16-linux-x64
See: https://www.npmjs.com/package/pkg
*/


import Axios from "axios";
import { promisify } from "util";
import * as Stream from "stream";
import { createWriteStream } from "fs";

import * as Jimp from "jimp";


enum Orientation { Vertical, Horizontal };
type LegendPixelPosition = { orientation: Orientation, base: number, start: number, end: number };
type Coordinates2D = { lat: number, lon: number };
type ImageDescription = { width: number, height: number, topLeftCoordinate: Coordinates2D, bottomRightCoordinate: Coordinates2D };
const maxPV = 1200;
const colorToPvDictionary = new Map<string, number>();
const finished = promisify(Stream.finished);
const baseFileName = new Date().toLocaleString().replace(" ", "_").replace(/:/g, "_").replace(/\//g, "_").replace(/,/g, "_");

function downloadFile(url: string, imageDescription: ImageDescription, legendDescription: LegendPixelPosition) {

    const imageFileName = "image" + baseFileName + ".png";
    const imagePathName = "./" + imageFileName;
    const writer = createWriteStream(imagePathName);

    Axios({ method: "get", url: url, responseType: "stream" }).then(response => {
        response.data.pipe(writer);
        finished(writer).then(() => {
            processImage(imagePathName, imageDescription, legendDescription);
        });
    }).catch(error => {
        console.log("Could not get an image at " + {url});
        console.log(error);
    });
}

function processImage(imagePathName: string, imageDescription: ImageDescription, legendDescription: LegendPixelPosition) {

    Jimp.read(imagePathName).then((image) => {

        // Generate {Color: PV} dictionary from image legend.
        for (let xPosition = legendDescription.start; xPosition <= legendDescription.end; xPosition++) {

            const rgba = Jimp.intToRGBA(image.getPixelColour(xPosition, legendDescription.base));
            const rgbString = rgba.r.toString() + rgba.g.toString() + rgba.b.toString();

            const pv = pvAtPosition(xPosition, legendDescription);

            colorToPvDictionary.set(rgbString, pv);
        }

        // Scan image.
        const row: string[] = [];
        for (let x = 0; x < image.getWidth(); x++) {
            for (let y = 0; y < image.getHeight(); y++) {
                const rgba = Jimp.intToRGBA(image.getPixelColor(x, y));
                const rgbString = rgba.r.toString() + rgba.g.toString() + rgba.b.toString();
                const pv = colorToPvDictionary.get(rgbString) ?? 0;
                let pvString: string;
                if (pv == 0) {
                    pvString = "000"
                } else {
                    pvString = pv.toString()
                    const coordinate = xyToCoordinate(x, y, serisImageDescription);
                    row.push(`${coordinate.lat}\t${coordinate.lon}\t${pvString}`);
                };
            }
        }
        writeToFile(row);

    }).catch(error => {
        console.log("Jimp could not read image file.");
        console.log(error);
    });

}

function pvAtPosition(position: number, legendPosition: LegendPixelPosition) {
    switch (legendPosition.orientation) {
        case Orientation.Horizontal:
            return Math.round((position - legendPosition.start) * (1200/ (legendPosition.end - legendPosition.start)));
        case Orientation.Vertical:
            return 0; // To Implement
    }
};

function xyToCoordinate(x: number, y: number, imageDescription: ImageDescription): Coordinates2D {

    const latDelta = ((imageDescription.topLeftCoordinate.lat - imageDescription.bottomRightCoordinate.lat) / imageDescription.height) * x;
    const lonDelta = ((imageDescription.bottomRightCoordinate.lon - imageDescription.topLeftCoordinate.lon) / imageDescription.width) * y;

    const lat = Math.round((imageDescription.topLeftCoordinate.lat + latDelta) * 100000) / 100000;
    const lon = Math.round((imageDescription.topLeftCoordinate.lon + lonDelta) * 100000) / 100000;

    return {lat: lat, lon: lon}
};

function writeToFile(data: string[]) {
    // console.log(...data);
    const outputFileName = "pv" + baseFileName + ".txt";
    const outputPathName = "./" + outputFileName;

    const writeStream = createWriteStream(outputPathName);
    data.forEach(value => writeStream.write(`${value}\n`));

    writeStream.on('finish', () => {
        // console.log(`wrote all the array data to file ${outputPathName}`);
    });

    writeStream.on('error', (err) => {
        console.error(`There is an error writing the file ${outputPathName} => ${err}`)
    });

    writeStream.end();

};

const serisImageDescription: ImageDescription = { width: 1184, height: 663, topLeftCoordinate: { lat: 1.47403, lon: 103.61444 }, bottomRightCoordinate: { lat: 1.2340, lon: 104.03612 } };
const serisLegendDescription: LegendPixelPosition = { orientation: Orientation.Horizontal, base: 509, start: 860, end: 1116 };
const serisImageURL: string = "https://www.solar-repository.sg/ftp_up/irradiance/NSR_IrrMap.png?y=50EF9CEF0DCCB8C61DD3340D73616F5B";
downloadFile(serisImageURL, serisImageDescription, serisLegendDescription);

//https://www.ema.gov.sg/solarmap.aspx

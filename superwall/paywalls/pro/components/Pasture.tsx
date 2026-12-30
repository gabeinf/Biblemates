import { useEffect, useState } from "react";
import { EventType } from "@rive-app/react-canvas";
import { RuntimeLoader, useRive } from "@rive-app/react-canvas";
import wasm from "@rive-app/canvas/rive.wasm?url";
import sheep from "../assets/sheep.riv";
import still from "../assets/woolly.png";
RuntimeLoader.setWasmUrl(wasm);
RuntimeLoader.setWasmFallbackUrl(null);
function Woolly() {
  const [painted, setPainted] = useState(false);
  const { rive, RiveComponent } = useRive({
    src: sheep,
    artboard: "Sheep",
    stateMachines: "Sheep",
    autoBind: true,
    autoplay: true,
  });
  // A loaded Rive instance can still have a blank canvas.
  useEffect(() => {
    if (!rive) return;
    let frame = 0;
    function onFirstAdvance() {
      rive?.off(EventType.Advance, onFirstAdvance);
      frame = requestAnimationFrame(() => setPainted(true));
    }
    rive.on(EventType.Advance, onFirstAdvance);
    return () => {
      rive.off(EventType.Advance, onFirstAdvance);
      cancelAnimationFrame(frame);
    };
  }, [rive]);
  return (
    <div className="wool">
      {(!rive || !painted) && <img src={still} alt="" />}
      <RiveComponent style={{ opacity: painted ? 1 : 0 }} />
    </div>
  );
}
export default function Pasture() {
  return (
    <div className="pasture">
      <svg
        viewBox="0 0 400 230"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden
      >
        <circle cx="306" cy="79" r="58" fill="#fffad7" opacity=".38" />
        <circle cx="306" cy="79" r="44" fill="#fff6ba" />
        <path
          fill="#fffdf0"
          d="M-30 63Q0 12 27 47Q51 4 81 51Q110 47 118 67H-30M260 85Q270 67 293 72Q312 33 348 61Q379 22 421 62V85"
        />
        <path fill="#84bd9b" d="M0 130Q76 47 221 128Q340 75 410 84V230H0" />
        <path fill="#b7df74" d="M0 100Q150 106 203 154Q317 95 410 115V230H0" />
        {[20, 53, 338, 380].map((x, i) => (
          <g
            key={x}
            transform={"translate(" + x + " " + [90, 108, 107, 83][i] + ")"}
          >
            <rect x="-4" y="10" width="8" height="39" rx="4" fill="#967354" />
            <ellipse rx="20" ry="32" fill="#449679" />
            <ellipse cx="-5" cy="-7" rx="15" ry="24" fill="#65b676" />
          </g>
        ))}
        <path fill="#89cb65" d="M0 148Q95 122 198 164Q300 119 410 140V230H0" />
        <path fill="#a4da68" d="M0 188Q162 129 400 181V230H0" />
        <ellipse
          cx="200"
          cy="180"
          rx="69"
          ry="10"
          fill="#639e49"
          opacity=".5"
        />
        {[
          [42, 175],
          [81, 161],
          [109, 187],
          [305, 169],
          [337, 184],
          [369, 155],
        ].map(([x, y]) => (
          <g key={x} transform={"translate(" + x + " " + y + ")"}>
            {[0, 72, 144, 216, 288].map((a) => (
              <circle
                key={a}
                transform={"rotate(" + a + ")"}
                cy="-4"
                r="3"
                fill="white"
              />
            ))}
            <circle r="2.8" fill="#ffb738" />
          </g>
        ))}
      </svg>
      {matchMedia("(prefers-reduced-motion: reduce)").matches ? (
        <img className="still" src={still} alt="Woolly" />
      ) : (
        <Woolly />
      )}
    </div>
  );
}

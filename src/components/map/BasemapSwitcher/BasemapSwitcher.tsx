import type { ReactElement } from "react";

import { Wrapper, Pill } from "./BasemapSwitcher.styles";
import type { BasemapId } from "../../../openlayers/map";

type Props = {
  onChange: (which: BasemapId) => void;
};

const BasemapSwitcher = ({ onChange }: Props): ReactElement => (
  <Wrapper>
    <Pill onClick={() => onChange("osm")}>OSM</Pill>
    <Pill onClick={() => onChange("satellite")}>Satellite</Pill>
  </Wrapper>
);

export default BasemapSwitcher;

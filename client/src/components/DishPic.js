import {Plate} from "./icons";

// A small square dish photo, or a plate drawing when there's none.
export default function DishPic({src, size = 30}) {
  return (
    <span className="dish-thumb">
      {src ? <img src={src} alt="" loading="lazy" /> : <Plate size={size} />}
    </span>
  );
}

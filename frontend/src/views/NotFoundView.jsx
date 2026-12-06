import { Empty } from "../lib/ui.jsx";
import { Link } from "../lib/router.jsx";

export default function NotFoundView() {
  return (
    <div className="container-narrow">
      <Empty
        icon="search"
        title="We could not find that page"
        action={
          <div className="row" style={{ justifyContent: "center" }}>
            <Link to="/" className="btn btn-primary">
              Go to the home page
            </Link>
            <Link to="/check" className="btn">
              Check a complaint
            </Link>
          </div>
        }
      >
        The link may be old or mistyped. Complaint numbers are checked on the Check page.
      </Empty>
    </div>
  );
}

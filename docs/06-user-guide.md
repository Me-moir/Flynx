# 6. User guide and screenshots

These screenshots come from the running system with the demo data. The course's documentation template asks for these five views. They're all here, from more than one module:

| Template item | Screenshots |
|---|---|
| Home or dashboard page | [1](#customer-site) home, [10](#operator-portal) operator overview, [18](#admin-portal) admin dashboard |
| Read view: a table of live records | [11](#operator-portal) aircraft, [19](#admin-portal) airports, [26](#admin-portal) bookings |
| Create form, with validation errors on blank fields | [5](#customer-site) booking, [12](#operator-portal) aircraft, [14](#operator-portal) crew, [20](#admin-portal) airport |
| Update form | [13](#operator-portal) aircraft, [23](#admin-portal) airport |
| Delete confirmation | [16](#operator-portal) crew member, [24](#admin-portal) airport |

## Customer site

**1. Home.** Search for a charter by departure, destination, date and passengers. The map shows every airport and heliport FLYNX flies to.

![Home page](screenshots/01-home.png)

**2. Search results.** Only aircraft that are free at that time, big enough and able to fly that far are listed. Each shows the full price for the whole aircraft.

![Search results](screenshots/02-search-results.png)

**3. Aircraft details.** Specifications, crew, the times it's already booked, and a form to price a trip on this aircraft.

![Aircraft details](screenshots/03-aircraft-detail.png)

**4. Booking form.** Choose one way or round trip, add insurance, and enter each passenger. The fare breakdown on the right updates as you go and includes the Gold member discount. Points can take money off the fare.

![Booking form](screenshots/04-booking-form.png)

**5. Validation.** Pressing **Reserve and continue to payment** with a blank passenger name shows the error under the field. The message comes from `[Required]` on the request class in the C# API.

![Booking form with a validation error](screenshots/05-booking-validation.png)

**6. My trips.** Upcoming, past and cancelled trips, each with its booking reference and status.

![My trips](screenshots/06-my-trips.png)

**7. Trip details and live tracking.** The fare, the payments, and the aircraft's position, refreshed every 15 seconds. Cancellation shows the refund before you confirm.

![Trip with live tracking](screenshots/07-trip-live-tracking.png)

**8. E-ticket.** Printable, with the passenger list, crew and a QR code that opens the public booking check page.

![E-ticket](screenshots/08-e-ticket.png)

**9. Wallet.** Balance, top-ups and every change to it.

![Wallet](screenshots/09-wallet.png)

## Operator portal

**10. Overview.** Bookable aircraft, upcoming flights, earnings after FLYNX's 10% commission, and alerts such as a pilot licence about to expire.

![Operator overview](screenshots/10-owner-dashboard.png)

**11. Aircraft list (read).** The operator's fleet from the `aircraft` table.

![Aircraft list](screenshots/11-owner-aircraft-list.png)

**12. Add aircraft (create, with validation errors).** Pressing **Add aircraft** on a blank form shows a message under every required field.

![Add aircraft with validation errors](screenshots/12-owner-aircraft-validation.png)

**13. Edit aircraft (update).** Change any detail and press **Save changes**. The side panel shows the crew and the times the aircraft is already booked.

![Edit aircraft](screenshots/13-owner-aircraft-edit.png)

**14. Add crew member (create, with validation errors).** Aircraft, name and role are required. Pilots and co-pilots also need a licence number.

![Add crew member with validation errors](screenshots/14-owner-crew-validation.png)

**15. Crew member added.** The new person appears in the roster.

![Crew member added](screenshots/15-owner-crew-added.png)

**16. Remove crew member (delete confirmation).** The dialog says what will happen and offers a way to keep the record.

![Remove crew member confirmation](screenshots/16-owner-crew-delete-confirm.png)

**17. Removed.** The row is gone from the database and the list.

![Crew member removed](screenshots/17-owner-crew-deleted.png)

## Admin portal

**18. Dashboard.** Revenue after refunds, FLYNX's commission, flights, fleet use, and the things that need attention. The monthly chart has a **Show table** button for the exact figures. [Full page](screenshots/18b-admin-dashboard-full.png).

![Admin dashboard](screenshots/18-admin-dashboard.png)

**19. Airports (read).** Every airport and heliport, with how many aircraft are based there.

![Airports list](screenshots/19-admin-airports-list.png)

**20. Add airport (create, with validation errors).** Submitting the blank form shows what's missing. These messages come from the Data Annotations on `AirportUpsertRequest`.

![Add airport with validation errors](screenshots/20-admin-airport-validation.png)

**21. Form filled in.** The map checks that the coordinates are in the right place.

![Add airport filled in](screenshots/21-admin-airport-filled.png)

**22. Added.** "QCHP added." and the list now has 21 places.

![Airport added](screenshots/22-admin-airport-created.png)

**23. Edit airport (update).**

![Edit airport](screenshots/23-admin-airport-edit.png)

**24. Delete airport (delete confirmation).** Airports used by aircraft or bookings can't be deleted. The dialog says to hide them instead.

![Delete airport confirmation](screenshots/24-admin-airport-delete-confirm.png)

**25. Deleted.**

![Airport deleted](screenshots/25-admin-airport-deleted.png)

**26. Bookings.** Every booking, filterable by status, aircraft and dates. Open one to reschedule, cancel with a refund, or mark it flown.

![Bookings](screenshots/26-admin-reservations.png)

**27. Reports.** Sales, routes and fleet use for any period. **Print** or **Download CSV**.

![Reports](screenshots/27-admin-reports.png)

**28. Audit log.** The airport and crew changes made above, with who made them and when.

![Audit log](screenshots/28-admin-audit-log.png)

## Backend

**29. API status page.** A Razor view rendered by `HomeController`, showing every table's live row count and the applied migrations. Use it as the database proof alongside the Supabase Table Editor.

![API status page](screenshots/29-api-status-page.png)

**30. API reference.** Every route, at `http://localhost:5080/scalar`.

![API reference](screenshots/30-api-reference.png)

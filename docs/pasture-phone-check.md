# Pasture: five minutes on a real phone

What a simulator and a browser cannot show. Use a release or TestFlight build (a development build is slower), signed in.
Write down the phone, the iOS or Android version, and what failed.

| #   | Do                                                                                                                       | Good                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Cold start.** Close the app fully, open it, tap Pasture.                                                               | Your farm shows within about 2 seconds. No other farm flashes first.                                                                           |
| 2   | **Smooth with a full farm.** Plant as much as you can, then swipe end to end for 20 seconds, fast and slow.              | No stutter, nothing blank at the edges, the phone stays cool.                                                                                  |
| 3   | **Fingers.** Hold the hoe and draw a line. Start a drag on the house with the hoe in hand. Slide from Tools onto a tool. | The line has no gaps. On the house the view moves and nothing is dug. Letting go on a tool takes it.                                           |
| 4   | **Haptics.** Dig a tile, buy a seed, try to buy something too dear.                                                      | A light tick, a success tap, a warning. Never a buzz per frame.                                                                                |
| 5   | **Ride in the evening.** After 8 PM ride home from town, and open a shop before 10 PM.                                   | Woolly is as dark as the cart. The phone's clock and battery are white and easy to read.                                                       |
| 6   | **Leave halfway.** Change tab in the middle of a ride, or lock the phone for a minute, then come back.                   | You are where the ride was going. The tab bar is back. Coins and crops are unchanged.                                                          |
| 7   | **Bad signal.** Turn on airplane mode, fill the market box, close the app, turn airplane mode off, open it.              | You can play on. The box is still full after reopening, and nothing was paid twice.                                                            |
| 8   | **Hen keyboard.** At Noa's workshop buy or rename a hen (needs a finished coop).                                         | The name field and its button stay above the keyboard, also with the suggestion bar and the emoji keyboard. The button works on the first tap. |
| 9   | **A real dawn.** Fill the box in the evening. Leave the app in the background and open it after 6 AM.                    | The night plays once, then Good Morning with the right total. The coins arrive once.                                                           |
| 10  | **Screen reader.** With VoiceOver or TalkBack: open Pasture, go to town, open the seed shop, buy one seed, close.        | Every stop says what it is. Focus stays inside the open sheet. The new coin count can be found.                                                |
| 11  | **Large text.** Set text to its largest size and open the bag, the tool shop and a rebuild sheet.                        | Nothing is cut off or hidden behind a button.                                                                                                  |

Known: the field's own tiles are drawn, not views, so a screen reader reaches buildings, animals and every button, but
cannot pick a single tile.

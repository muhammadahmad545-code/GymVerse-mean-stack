import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

/** Page titles read "Programs | GymVerse". Detail pages set their own title once loaded. */
@Injectable()
export class PageTitles extends TitleStrategy {
  private title = inject(Title);

  override updateTitle(state: RouterStateSnapshot): void {
    const title = this.buildTitle(state);
    this.title.setTitle(title ? `${title} | GymVerse` : 'GymVerse: train with people who know your name');
  }
}

export function setTitle(title: Title, text: string): void {
  title.setTitle(`${text} | GymVerse`);
}
